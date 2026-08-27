import { Check, Hand, X } from 'lucide-react'

import type { ApprovalRequest, DemoRole } from '../types/harness'

interface ApprovalCardProps {
  approval: ApprovalRequest
  role: DemoRole
  isPending: boolean
  onDecision: (approved: boolean) => void
}

export function ApprovalCard({ approval, role, isPending, onDecision }: ApprovalCardProps) {
  const canApprove = role === 'operator' || role === 'admin'

  return (
    <section className="approval-card" aria-live="polite">
      <div className="approval-icon">
        <Hand size={19} />
      </div>
      <div className="approval-content">
        <p className="eyebrow">Human-in-the-loop</p>
        <h2>需要你的明确确认</h2>
        <p>
          Agent 准备执行 <code>{approval.action}</code>：{approval.reason}
        </p>
        <div className="risk-row">
          <span className={`risk-pill risk-${approval.risk_level}`}>风险：{approval.risk_level}</span>
          <span>白名单工具 · 沙箱策略已生效</span>
        </div>
      </div>
      <div className="approval-actions">
        {canApprove ? (
          <>
            <button
              className="secondary-button danger"
              type="button"
              disabled={isPending}
              onClick={() => onDecision(false)}
            >
              <X size={16} />
              拒绝
            </button>
            <button
              className="primary-button"
              type="button"
              disabled={isPending}
              onClick={() => onDecision(true)}
            >
              <Check size={16} />
              {isPending ? '提交中…' : '批准并继续'}
            </button>
          </>
        ) : (
          <p className="permission-hint">切换为 operator 或 admin 后可处理此审批。</p>
        )}
      </div>
    </section>
  )
}
