import {
  Bot,
  Brain,
  CheckCircle2,
  Circle,
  FileSearch,
  ListTree,
  ShieldAlert,
  Wrench,
} from 'lucide-react'

import type { AgentRun, TraceEvent } from '../types/harness'
import { StatusBadge } from './StatusBadge'

const stageMeta: Record<string, { label: string; icon: typeof Bot }> = {
  receive: { label: '接收目标', icon: Bot },
  plan: { label: '任务规划', icon: ListTree },
  context: { label: '上下文组装', icon: Brain },
  skill: { label: '技能选择', icon: FileSearch },
  tool: { label: '工具调用', icon: Wrench },
  approval: { label: '人工确认', icon: ShieldAlert },
  validate: { label: '结果验证', icon: CheckCircle2 },
  finish: { label: '运行完成', icon: CheckCircle2 },
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value))
}

function EventRow({ event, index }: { event: TraceEvent; index: number }) {
  const meta = stageMeta[event.stage] ?? { label: event.stage, icon: Circle }
  const Icon = meta.icon

  return (
    <article className="trace-event">
      <div className="trace-rail">
        <span className={`trace-icon stage-${event.stage}`}>
          <Icon size={15} />
        </span>
        {index !== -1 && <span className="trace-line" />}
      </div>
      <div className="trace-copy">
        <div className="trace-title-row">
          <span>{meta.label}</span>
          <time>{formatTime(event.created_at)}</time>
        </div>
        <p>{event.message}</p>
        {(event.input_summary || event.output_summary) && (
          <details>
            <summary>查看输入 / 输出摘要</summary>
            {event.input_summary && <code>IN · {event.input_summary}</code>}
            {event.output_summary && <code>OUT · {event.output_summary}</code>}
          </details>
        )}
      </div>
    </article>
  )
}

export function TraceTimeline({ run }: { run?: AgentRun | null }) {
  if (!run) {
    return (
      <section className="panel trace-panel empty-trace">
        <Bot size={24} />
        <h2>等待一次运行</h2>
        <p>创建任务后，Agent loop 的每个阶段都会以可回放轨迹显示在这里。</p>
      </section>
    )
  }

  return (
    <section className="panel trace-panel">
      <div className="panel-title-row">
        <div>
          <p className="eyebrow">可观察性与追踪</p>
          <h2>运行轨迹</h2>
        </div>
        <StatusBadge status={run.status} />
      </div>
      <p className="run-goal">“{run.goal}”</p>

      <div className="plan-strip">
        {run.plan.map((step, index) => (
          <div className={`plan-step plan-${step.status}`} key={step.id}>
            <span>{index + 1}</span>
            <div>
              <strong>{step.title}</strong>
              {step.description && <small>{step.description}</small>}
            </div>
          </div>
        ))}
      </div>

      <div className="trace-list">
        {run.trace_events.map((event, index) => (
          <EventRow event={event} index={index === run.trace_events.length - 1 ? -1 : index} key={event.id} />
        ))}
      </div>

      {run.output && (
        <div className="run-output">
          <p className="eyebrow">验证后的结果</p>
          <p>{run.output}</p>
        </div>
      )}
    </section>
  )
}
