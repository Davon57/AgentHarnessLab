import type { RunStatus } from '../types/harness'

const labels: Record<RunStatus, string> = {
  queued: '排队中',
  running: '运行中',
  awaiting_approval: '等待人工确认',
  completed: '已完成',
  rejected: '已拒绝',
  failed: '失败',
}

export function StatusBadge({ status }: { status: RunStatus }) {
  return <span className={`status-badge status-${status}`}>{labels[status] ?? status}</span>
}
