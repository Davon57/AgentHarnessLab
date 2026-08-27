import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, ClipboardCheck, Play, ShieldCheck } from 'lucide-react'

import { api } from '../api/client'
import { useLabStore } from '../store/labStore'

export function EvaluationsPage() {
  const queryClient = useQueryClient()
  const role = useLabStore((state) => state.role)
  const evaluationsQuery = useQuery({ queryKey: ['evaluations'], queryFn: api.listEvaluations })
  const runEvaluations = useMutation({
    mutationFn: () => api.runEvaluations(role),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['evaluations'] }),
  })

  const results = evaluationsQuery.data ?? []
  const passed = results.filter((result) => result.passed).length
  const average = results.length
    ? Math.round(results.reduce((sum, result) => sum + result.score, 0) / results.length)
    : 0

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">
            <ClipboardCheck size={14} />
            验证与 CI 集成
          </p>
          <h1>把“看起来能跑”变成可验证的行为</h1>
          <p>内置场景覆盖规划输出、写操作审批以及权限拒绝，结果可作为 CI 的基础信号。</p>
        </div>
        <button
          className="primary-button"
          disabled={role === 'viewer' || runEvaluations.isPending}
          onClick={() => runEvaluations.mutate()}
        >
          <Play size={16} fill="currentColor" />
          {runEvaluations.isPending ? '评测运行中…' : '运行内置评测'}
        </button>
      </header>

      {role === 'viewer' && <p className="permission-hint page-hint">viewer 不能启动评测，请切换角色。</p>}
      {runEvaluations.error && <p className="error-text">{runEvaluations.error.message}</p>}

      <section className="evaluation-summary">
        <article className="evaluation-score panel">
          <div className="score-ring">
            <span>{average}</span>
            <small>/ 100</small>
          </div>
          <div>
            <p className="eyebrow">最新评测得分</p>
            <h2>{results.length ? '基础防护与状态流转' : '尚未运行评测'}</h2>
            <p>通过 {passed} / {results.length || 3} 个场景</p>
          </div>
        </article>
        <article className="ci-note">
          <ShieldCheck size={20} />
          <div>
            <strong>下一步接入 CI</strong>
            <p>后端 pytest 与前端 build 已分离；GitHub Actions 将它们作为两个独立检查执行。</p>
          </div>
        </article>
      </section>

      <section className="panel evaluation-list-panel">
        <div className="panel-title-row">
          <div>
            <p className="eyebrow">Evaluation cases</p>
            <h2>场景结果</h2>
          </div>
        </div>
        {!results.length && <p className="muted">运行内置评测后，这里会展示可追踪的结果。</p>}
        <div className="evaluation-list">
          {results.map((result) => (
            <article className="evaluation-item" key={result.id}>
              <span className={result.passed ? 'evaluation-icon passed' : 'evaluation-icon failed'}>
                <CheckCircle2 size={18} />
              </span>
              <div>
                <strong>{result.scenario}</strong>
                <p>{result.summary}</p>
                <small>{new Date(result.created_at).toLocaleString('zh-CN')}</small>
              </div>
              <span className={result.passed ? 'score-pass' : 'score-fail'}>{result.score} 分</span>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
