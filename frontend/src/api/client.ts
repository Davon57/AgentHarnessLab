import type {
  AgentRun,
  ArchitectureMap,
  Catalog,
  DemoRole,
  EvaluationResult,
  MemoryItem,
} from '../types/harness'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

type RequestOptions = RequestInit & {
  role?: DemoRole
}

interface ApiTraceEvent {
  id: string
  stage: string
  message: string
  input_summary: unknown
  output_summary: unknown
  status: string
  occurred_at: string
}

interface ApiApproval {
  id: string
  tool_name: string
  reason: string
  requested_permissions: { permission_level?: string }
  status: 'pending' | 'approved' | 'rejected'
  requested_at: string
}

interface ApiRun {
  id: string
  goal: string
  profile: string
  skill_ids: string[]
  status: AgentRun['status']
  output_summary: string | null
  created_at: string
  updated_at: string
  traces: ApiTraceEvent[]
  approvals: ApiApproval[]
}

interface ApiCatalog {
  lessons: Array<{ id: string; title: string; outcome: string }>
  tools: Array<{
    id: string
    name: string
    description: string
    permission_level: string
    requires_approval: boolean
    sandbox_policy: string
  }>
  skills: Catalog['skills']
  principles: string[]
}

interface ApiArchitecture {
  topics: Array<{
    topic: string
    capability: string
    implementation: string[]
    status: string
  }>
}

interface ApiEvaluation {
  id: string
  case_name: string
  passed: boolean
  detail: string
  created_at: string
}

interface ApiEvaluationSuite {
  results: ApiEvaluation[]
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { role = 'operator', headers, ...init } = options
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Demo-Role': role,
      ...headers,
    },
  })

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      typeof data?.detail === 'string'
        ? data.detail
        : '服务暂时不可用，请确认后端已经启动。'
    throw new ApiError(response.status, message)
  }

  return data as T
}

function summary(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

function makePlan(run: ApiRun): AgentRun['plan'] {
  const stages = [
    { id: 'receive', title: '接收目标' },
    { id: 'plan', title: '任务规划' },
    { id: 'context', title: '上下文组装' },
    { id: 'select_skill', title: '技能选择' },
    { id: 'tool', title: '受控工具调用' },
    { id: 'validate', title: '结果验证' },
    { id: 'finish', title: '完成' },
  ]
  const visitedStages = new Map(run.traces.map((trace) => [trace.stage, trace.status]))

  return stages.map((stage) => {
    const traceStatus = visitedStages.get(stage.id)
    let status: AgentRun['plan'][number]['status'] = 'pending'

    if (traceStatus === 'awaiting_approval') status = 'blocked'
    else if (traceStatus) status = 'completed'
    else if (run.status === 'rejected' && ['validate'].includes(stage.id)) status = 'skipped'
    else if (run.status === 'completed' && stage.id !== 'finish') status = 'completed'

    return { ...stage, status }
  })
}

function mapRun(run: ApiRun): AgentRun {
  return {
    id: run.id,
    goal: run.goal,
    profile: run.profile,
    status: run.status,
    selected_skill_ids: run.skill_ids,
    plan: makePlan(run),
    output: run.output_summary,
    created_at: run.created_at,
    updated_at: run.updated_at,
    trace_events: run.traces.map((event) => ({
      id: event.id,
      stage: event.stage === 'select_skill' ? 'skill' : event.stage,
      message: event.message,
      input_summary: summary(event.input_summary),
      output_summary: summary(event.output_summary),
      status: event.status,
      created_at: event.occurred_at,
    })),
    approvals: run.approvals.map((approval) => ({
      id: approval.id,
      action: approval.tool_name,
      reason: approval.reason,
      risk_level:
        approval.requested_permissions.permission_level === 'write' ? 'medium' : 'low',
      status: approval.status,
      created_at: approval.requested_at,
    })),
  }
}

function mapCatalog(catalog: ApiCatalog): Catalog {
  return {
    lessons: catalog.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      group: '核心实验',
      description: lesson.outcome,
      concepts: [],
    })),
    tools: catalog.tools.map((tool) => ({
      id: tool.id,
      name: tool.name,
      description: tool.description,
      permission: tool.permission_level,
      requires_approval: tool.requires_approval,
      sandbox_policy: tool.sandbox_policy,
    })),
    skills: catalog.skills,
    principles: catalog.principles,
  }
}

function mapArchitecture(architecture: ApiArchitecture): ArchitectureMap {
  return {
    items: architecture.topics.map((topic) => ({
      topic: topic.topic,
      capability: topic.capability,
      location: topic.implementation.length
        ? topic.implementation.join(' · ')
        : 'app/agent.py（待替换确定性选择器）',
      status:
        topic.status === 'implemented'
          ? 'implemented'
          : topic.status.includes('demo')
            ? 'demo'
            : 'extension',
    })),
  }
}

function mapEvaluation(result: ApiEvaluation): EvaluationResult {
  return {
    id: result.id,
    scenario: result.case_name,
    score: result.passed ? 100 : 0,
    passed: result.passed,
    summary: result.detail,
    created_at: result.created_at,
  }
}

export const api = {
  health: () => request<{ status: string }>('/api/health'),
  getCatalog: async () => mapCatalog(await request<ApiCatalog>('/api/catalog')),
  getArchitecture: async () => mapArchitecture(await request<ApiArchitecture>('/api/architecture')),
  listRuns: async () => (await request<ApiRun[]>('/api/runs')).map(mapRun),
  getRun: async (runId: string) => mapRun(await request<ApiRun>(`/api/runs/${runId}`)),
  createRun: (
    input: { goal: string; profile: string; skill_ids: string[] },
    role: DemoRole,
  ) =>
    request<ApiRun>('/api/runs', {
      method: 'POST',
      role,
      body: JSON.stringify(input),
    }).then(mapRun),
  decideApproval: (
    runId: string,
    approvalId: string,
    approved: boolean,
    role: DemoRole,
  ) =>
    request<ApiRun>(`/api/runs/${runId}/approvals/${approvalId}`, {
      method: 'POST',
      role,
      body: JSON.stringify({ approved }),
    }).then(mapRun),
  listMemories: () => request<MemoryItem[]>('/api/memories'),
  createMemory: (
    input: Pick<MemoryItem, 'key' | 'content' | 'scope'>,
    role: DemoRole,
  ) =>
    request<MemoryItem>('/api/memories', {
      method: 'POST',
      role,
      body: JSON.stringify(input),
    }),
  listEvaluations: async () =>
    (await request<ApiEvaluation[]>('/api/evaluations')).map(mapEvaluation),
  runEvaluations: async (role: DemoRole) =>
    (await request<ApiEvaluationSuite>('/api/evaluations/run', {
      method: 'POST',
      role,
    })).results.map(mapEvaluation),
}
