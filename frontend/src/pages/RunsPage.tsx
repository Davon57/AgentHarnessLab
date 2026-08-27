import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, Clock3, PlayCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { api } from '../api/client'
import { StatusBadge } from '../components/StatusBadge'
import { useLabStore } from '../store/labStore'

function formatDate(value: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

export function RunsPage() {
  const navigate = useNavigate()
  const setActiveRunId = useLabStore((state) => state.setActiveRunId)
  const runsQuery = useQuery({ queryKey: ['runs'], queryFn: api.listRuns })

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">
            <Clock3 size={14} />
            Task runner · 状态机
          </p>
          <h1>所有 Agent 运行</h1>
          <p>每条任务都保留目标、执行档位、阶段计划和可审计轨迹。</p>
        </div>
        <button className="primary-button" onClick={() => navigate('/')}>
          <PlayCircle size={17} />
          新建运行
        </button>
      </header>

      <section className="panel table-panel">
        {runsQuery.isLoading && <p className="muted table-message">正在读取运行记录…</p>}
        {runsQuery.error && <p className="error-text">无法读取运行记录：{runsQuery.error.message}</p>}
        {runsQuery.data?.length === 0 && (
          <p className="muted table-message">尚无运行记录。回到实验台启动第一个任务。</p>
        )}
        {!!runsQuery.data?.length && (
          <div className="runs-table">
            <div className="table-header">
              <span>任务目标</span>
              <span>档位</span>
              <span>状态</span>
              <span>最近更新</span>
              <span aria-label="操作" />
            </div>
            {runsQuery.data.map((run) => (
              <button
                className="table-row"
                key={run.id}
                onClick={() => {
                  setActiveRunId(run.id)
                  navigate('/')
                }}
              >
                <span className="goal-cell">
                  <strong>{run.goal}</strong>
                  <small>{run.selected_skill_ids.length ? run.selected_skill_ids.join(' · ') : '未指定额外技能'}</small>
                </span>
                <span className="mono-cell">{run.profile}</span>
                <span>
                  <StatusBadge status={run.status} />
                </span>
                <time>{formatDate(run.updated_at)}</time>
                <ArrowUpRight size={17} />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
