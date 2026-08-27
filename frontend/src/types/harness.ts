export type DemoRole = 'viewer' | 'operator' | 'admin'

export type RunStatus =
  | 'queued'
  | 'running'
  | 'awaiting_approval'
  | 'completed'
  | 'rejected'
  | 'failed'

export type TraceStage =
  | 'receive'
  | 'plan'
  | 'context'
  | 'skill'
  | 'tool'
  | 'validate'
  | 'finish'
  | 'approval'

export interface PlanStep {
  id: string
  title: string
  description?: string
  status: 'pending' | 'running' | 'completed' | 'skipped' | 'blocked'
}

export interface TraceEvent {
  id: string
  stage: TraceStage | string
  message: string
  input_summary?: string
  output_summary?: string
  status?: string
  created_at: string
}

export interface ApprovalRequest {
  id: string
  action: string
  reason: string
  risk_level: 'low' | 'medium' | 'high' | string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
}

export interface AgentRun {
  id: string
  goal: string
  profile: 'fast' | 'balanced' | 'strict' | string
  status: RunStatus
  selected_skill_ids: string[]
  plan: PlanStep[]
  output?: string | null
  created_at: string
  updated_at: string
  trace_events: TraceEvent[]
  approvals: ApprovalRequest[]
}

export interface MemoryItem {
  id: string
  key: string
  content: string
  scope: 'working' | 'long_term' | 'project' | string
  source?: string
  created_at: string
}

export interface Skill {
  id: string
  name: string
  description: string
  prompt_hint?: string
  tools?: string[]
}

export interface ToolDefinition {
  id: string
  name: string
  description: string
  permission: string
  requires_approval: boolean
  sandbox_policy: string
}

export interface Lesson {
  id: string
  title: string
  group: string
  description: string
  concepts: string[]
  implemented_by?: string
}

export interface Catalog {
  lessons: Lesson[]
  tools: ToolDefinition[]
  skills: Skill[]
  principles: string[]
}

export interface EvaluationResult {
  id: string
  scenario: string
  score: number
  passed: boolean
  summary: string
  created_at: string
}

export interface ArchitectureItem {
  topic: string
  capability: string
  location: string
  status: 'implemented' | 'demo' | 'extension'
}

export interface ArchitectureMap {
  items: ArchitectureItem[]
}
