import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, BrainCircuit, Plus, Search } from 'lucide-react'

import { api } from '../api/client'
import { useLabStore } from '../store/labStore'

export function MemoryPage() {
  const queryClient = useQueryClient()
  const role = useLabStore((state) => state.role)
  const [key, setKey] = useState('')
  const [content, setContent] = useState('')
  const [scope, setScope] = useState('long_term')

  const memoriesQuery = useQuery({ queryKey: ['memories'], queryFn: api.listMemories })
  const createMemory = useMutation({
    mutationFn: () => api.createMemory({ key, content, scope }, role),
    onSuccess: () => {
      setKey('')
      setContent('')
      queryClient.invalidateQueries({ queryKey: ['memories'] })
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!key.trim() || !content.trim() || role === 'viewer') return
    createMemory.mutate()
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">
            <BrainCircuit size={14} />
            Memory · State · Context compression
          </p>
          <h1>记忆库与状态边界</h1>
          <p>将可复用事实持久化；运行时只挑选与当前目标相关的内容进入有限上下文。</p>
        </div>
      </header>

      <div className="memory-layout">
        <section className="panel">
          <div className="panel-title-row">
            <div>
              <p className="eyebrow">长期记忆</p>
              <h2>可检索事实</h2>
            </div>
            <Search size={19} className="title-icon" />
          </div>

          {memoriesQuery.isLoading && <p className="muted">正在读取记忆…</p>}
          {memoriesQuery.error && <p className="error-text">{memoriesQuery.error.message}</p>}
          <div className="memory-list">
            {memoriesQuery.data?.map((memory) => (
              <article className="memory-item" key={memory.id}>
                <div className="memory-item-top">
                  <code>{memory.key}</code>
                  <span className={`scope-pill scope-${memory.scope}`}>{memory.scope}</span>
                </div>
                <p>{memory.content}</p>
                <small>{memory.source ?? '由学习者创建'} · {new Date(memory.created_at).toLocaleString('zh-CN')}</small>
              </article>
            ))}
            {memoriesQuery.data?.length === 0 && <p className="muted">还没有持久化记忆。</p>}
          </div>
        </section>

        <aside className="right-rail">
          <section className="panel compact-panel">
            <div className="panel-title-row">
              <div>
                <p className="eyebrow">记忆编辑器</p>
                <h2>添加一条事实</h2>
              </div>
              <Plus size={19} className="title-icon" />
            </div>
            <form className="memory-form" onSubmit={submit}>
              <label>
                键名
                <input
                  value={key}
                  onChange={(event) => setKey(event.target.value)}
                  placeholder="例如：approval_policy"
                />
              </label>
              <label>
                内容
                <textarea
                  rows={4}
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  placeholder="写下一个可在后续运行中复用的事实"
                />
              </label>
              <label>
                作用域
                <select value={scope} onChange={(event) => setScope(event.target.value)}>
                  <option value="long_term">long_term</option>
                  <option value="project">project</option>
                  <option value="working">working</option>
                </select>
              </label>
              <button
                className="primary-button full-button"
                type="submit"
                disabled={role === 'viewer' || createMemory.isPending}
              >
                <Archive size={16} />
                {createMemory.isPending ? '保存中…' : '写入记忆'}
              </button>
              {role === 'viewer' && <p className="permission-hint">viewer 角色只能查看记忆。</p>}
              {createMemory.error && <p className="error-text">{createMemory.error.message}</p>}
            </form>
          </section>

          <section className="memory-callout">
            <BrainCircuit size={20} />
            <div>
              <strong>压缩策略</strong>
              <p>优先读取当前目标相关的少量条目，避免历史记录无限膨胀并污染 Agent 判断。</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
