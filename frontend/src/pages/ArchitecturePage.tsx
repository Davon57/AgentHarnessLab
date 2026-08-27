import { useQuery } from '@tanstack/react-query'
import { Boxes, Code2, Layers3, Network, Route, ShieldCheck } from 'lucide-react'

import { api } from '../api/client'

const statusLabels = {
  implemented: '已实现',
  demo: '演示化实现',
  extension: '可扩展点',
}

export function ArchitecturePage() {
  const architectureQuery = useQuery({ queryKey: ['architecture'], queryFn: api.getArchitecture })
  const items = architectureQuery.data?.items ?? []

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">
            <Network size={14} />
            Design language · Reference implementation
          </p>
          <h1>每个概念都有一个可定位的实现</h1>
          <p>这是一个学习项目而不是黑盒框架：从目录、接口到可视化界面，都能追溯每项 Harness 能力。</p>
        </div>
      </header>

      <section className="architecture-overview">
        <article className="architecture-hero panel">
          <div className="architecture-flow">
            {[
              ['目标', Route],
              ['规划', Layers3],
              ['受控执行', Boxes],
              ['验证', ShieldCheck],
            ].map(([label, Icon], index) => {
              const StepIcon = Icon as typeof Route
              return (
                <div className="architecture-flow-step" key={label as string}>
                  <StepIcon size={19} />
                  <span>{label as string}</span>
                  {index < 3 && <i>→</i>}
                </div>
              )
            })}
          </div>
          <div>
            <p className="eyebrow">最小闭环</p>
            <h2>目标 → 规划 → 受控工具 → 验证</h2>
            <p>
              任务只通过明确的运行状态机推进。写入操作暂停在审批闸门，验证失败会留下结构化轨迹而不是悄悄吞掉。
            </p>
          </div>
        </article>
        <article className="architecture-note">
          <Code2 size={20} />
          <div>
            <strong>经典技术栈，刻意保持简单</strong>
            <p>React + TypeScript + Vite 管理交互；FastAPI + SQLAlchemy + SQLite/PostgreSQL 管理 API 与状态。</p>
          </div>
        </article>
      </section>

      <section className="panel architecture-map">
        <div className="panel-title-row">
          <div>
            <p className="eyebrow">学习目录 → 工程映射</p>
            <h2>Harness 能力清单</h2>
          </div>
          <span className="count-pill">{items.length} 项</span>
        </div>

        {architectureQuery.isLoading && <p className="muted">正在读取架构映射…</p>}
        {architectureQuery.error && <p className="error-text">{architectureQuery.error.message}</p>}
        <div className="architecture-grid">
          {items.map((item) => (
            <article className="architecture-item" key={`${item.topic}-${item.location}`}>
              <div className="architecture-item-head">
                <h3>{item.topic}</h3>
                <span className={`implementation-tag ${item.status}`}>
                  {statusLabels[item.status] ?? item.status}
                </span>
              </div>
              <p>{item.capability}</p>
              <code>{item.location}</code>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
