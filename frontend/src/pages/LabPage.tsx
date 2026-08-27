import { useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BookOpenCheck,
  BrainCircuit,
  CircleAlert,
  Cpu,
  Database,
  RefreshCw,
  ShieldCheck,
  Wrench,
} from 'lucide-react'

import { api } from '../api/client'
import { ApprovalCard } from '../components/ApprovalCard'
import { MetricCard } from '../components/MetricCard'
import { RunComposer } from '../components/RunComposer'
import { TraceTimeline } from '../components/TraceTimeline'
import { useLabStore } from '../store/labStore'
import type { AgentRun, Catalog, ToolDefinition } from '../types/harness'

const emptyCatalog: Catalog = { lessons: [], skills: [], tools: [], principles: [] }

function ToolRow({ tool }: { tool: ToolDefinition }) {
  return (
    <li className="tool-row">
      <span className="tool-icon">
        <Wrench size={15} />
      </span>
      <div>
        <strong>{tool.name}</strong>
        <small>{tool.description}</small>
      </div>
      <span className={tool.requires_approval ? 'tool-guard guarded' : 'tool-guard'}>
        {tool.requires_approval ? '需确认' : tool.permission}
      </span>
    </li>
  )
}

function activeRunFromList(runs: AgentRun[] | undefined, activeRunId: string | null) {
  if (!runs?.length) return null
  return runs.find((run) => run.id === activeRunId) ?? runs[0]
}

export function LabPage() {
  const queryClient = useQueryClient()
  const { role, activeRunId, setActiveRunId } = useLabStore()

  const catalogQuery = useQuery({
    queryKey: ['catalog'],
    queryFn: api.getCatalog,
    staleTime: 60_000,
  })
  const runsQuery = useQuery({ queryKey: ['runs'], queryFn: api.listRuns })
  const memoriesQuery = useQuery({ queryKey: ['memories'], queryFn: api.listMemories })

  const listedRun = activeRunFromList(runsQuery.data, activeRunId)
  const activeRunQuery = useQuery({
    queryKey: ['run', listedRun?.id],
    queryFn: () => api.getRun(listedRun!.id),
    enabled: Boolean(listedRun?.id),
    refetchInterval: listedRun?.status === 'running' ? 1_000 : false,
  })
  const activeRun = activeRunQuery.data ?? listedRun

  useEffect(() => {
    if (!activeRunId && runsQuery.data?.[0]) {
      setActiveRunId(runsQuery.data[0].id)
    }
  }, [activeRunId, runsQuery.data, setActiveRunId])

  const refreshRunData = () => {
    queryClient.invalidateQueries({ queryKey: ['runs'] })
    if (activeRun?.id) queryClient.invalidateQueries({ queryKey: ['run', activeRun.id] })
  }

  const createRun = useMutation({
    mutationFn: (input: { goal: string; profile: string; skill_ids: string[] }) => api.createRun(input, role),
    onSuccess: (run) => {
      setActiveRunId(run.id)
      queryClient.setQueryData(['run', run.id], run)
      queryClient.invalidateQueries({ queryKey: ['runs'] })
      queryClient.invalidateQueries({ queryKey: ['memories'] })
    },
  })

  const decideApproval = useMutation({
    mutationFn: ({ approvalId, approved }: { approvalId: string; approved: boolean }) =>
      api.decideApproval(activeRun!.id, approvalId, approved, role),
    onSuccess: (run) => {
      queryClient.setQueryData(['run', run.id], run)
      queryClient.invalidateQueries({ queryKey: ['runs'] })
      queryClient.invalidateQueries({ queryKey: ['memories'] })
    },
  })

  const catalog = catalogQuery.data ?? emptyCatalog
  const completedRuns = useMemo(
    () => runsQuery.data?.filter((run) => run.status === 'completed').length ?? 0,
    [runsQuery.data],
  )
  const pendingApprovals = useMemo(
    () =>
      runsQuery.data?.filter((run) => run.status === 'awaiting_approval').length ??
      0,
    [runsQuery.data],
  )
  const pendingApproval = activeRun?.approvals.find((item) => item.status === 'pending')
  const error =
    catalogQuery.error ?? runsQuery.error ?? memoriesQuery.error ?? createRun.error ?? decideApproval.error

  return (
    <div className="page page-lab">
      <header className="page-header">
        <div>
          <p className="eyebrow">
            <Cpu size={14} />
            参考实现 · 可运行学习项目
          </p>
          <h1>把 Agent Harness 变成可以观察的系统</h1>
          <p>
            不把 Agent 当成黑盒：从目标、计划、上下文到工具、审批、验证和评测，每个关键决策都能回放。
          </p>
        </div>
        <button className="icon-button" onClick={refreshRunData} title="刷新运行数据">
          <RefreshCw size={18} />
        </button>
      </header>

      {error && (
        <div className="connection-warning">
          <CircleAlert size={18} />
          <span>
            {error.message} 后端启动后刷新页面：<code>cd backend; uvicorn app.main:app --reload</code>
          </span>
        </div>
      )}

      <section className="metrics-grid" aria-label="实验室概览">
        <MetricCard
          label="已完成运行"
          value={completedRuns}
          detail="每次均含计划与验证轨迹"
          icon={<BookOpenCheck size={19} />}
          tone="blue"
        />
        <MetricCard
          label="待人工确认"
          value={pendingApprovals}
          detail="写入类工具必须经由审批"
          icon={<ShieldCheck size={19} />}
          tone="orange"
        />
        <MetricCard
          label="已注册技能"
          value={catalog.skills.length}
          detail="通过提示词与工具边界扩展"
          icon={<BrainCircuit size={19} />}
          tone="violet"
        />
        <MetricCard
          label="长期记忆"
          value={memoriesQuery.data?.length ?? 0}
          detail="存储跨运行可复用的事实"
          icon={<Database size={19} />}
          tone="green"
        />
      </section>

      <RunComposer
        skills={catalog.skills}
        role={role}
        isSubmitting={createRun.isPending}
        onSubmit={(input) => createRun.mutate(input)}
      />

      {pendingApproval && (
        <ApprovalCard
          approval={pendingApproval}
          role={role}
          isPending={decideApproval.isPending}
          onDecision={(approved) => decideApproval.mutate({ approvalId: pendingApproval.id, approved })}
        />
      )}

      <div className="lab-grid">
        <TraceTimeline run={activeRun} />

        <aside className="right-rail">
          <section className="panel compact-panel">
            <div className="panel-title-row">
              <div>
                <p className="eyebrow">工具设计</p>
                <h2>受控工具箱</h2>
              </div>
              <ShieldCheck className="title-icon success" size={19} />
            </div>
            <ul className="tool-list">
              {catalog.tools.map((tool) => (
                <ToolRow tool={tool} key={tool.id} />
              ))}
              {!catalog.tools.length && <li className="muted">正在读取工具注册表…</li>}
            </ul>
          </section>

          <section className="panel compact-panel principles-panel">
            <div className="panel-title-row">
              <div>
                <p className="eyebrow">安全 · 沙箱 · 权限</p>
                <h2>默认防护栏</h2>
              </div>
              <ShieldCheck className="title-icon success" size={19} />
            </div>
            <ul className="principle-list">
              {(catalog.principles.length
                ? catalog.principles
                : ['最小权限角色', '允许列表工具', '写入前人工确认']
              ).map((principle) => (
                <li key={principle}>{principle}</li>
              ))}
            </ul>
          </section>

          <section className="memory-callout">
            <BrainCircuit size={20} />
            <div>
              <strong>上下文不是无限的</strong>
              <p>工作记忆只保留当前运行；可复用结论进入长期记忆，并在上下文组装阶段按需检索。</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
