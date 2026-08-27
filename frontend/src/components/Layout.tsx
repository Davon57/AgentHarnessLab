import type { PropsWithChildren } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  BookOpen,
  BrainCircuit,
  FlaskConical,
  FolderKanban,
  Network,
  ShieldCheck,
} from 'lucide-react'

import { useLabStore } from '../store/labStore'
import type { DemoRole } from '../types/harness'

const navItems = [
  { to: '/', label: '实验台', icon: FlaskConical },
  { to: '/runs', label: '运行记录', icon: Activity },
  { to: '/memory', label: '记忆库', icon: BrainCircuit },
  { to: '/evaluations', label: '评测中心', icon: ShieldCheck },
  { to: '/architecture', label: '架构地图', icon: Network },
  { to: '/learn', label: '学习路径', icon: BookOpen },
]

const roleDescriptions: Record<DemoRole, string> = {
  viewer: '只读：可浏览轨迹与知识',
  operator: '操作员：可发起任务和审批',
  admin: '管理员：包含操作员全部权限',
}

export function Layout({ children }: PropsWithChildren) {
  const location = useLocation()
  const navigate = useNavigate()
  const { role, setRole } = useLabStore()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate('/')} aria-label="回到实验台">
          <span className="brand-mark">
            <FolderKanban size={20} strokeWidth={2.5} />
          </span>
          <span>
            <strong>Harness Lab</strong>
            <small>从任务到验证的 Agent 实验场</small>
          </span>
        </button>

        <nav className="sidebar-nav" aria-label="主导航">
          <p className="nav-caption">工作区</p>
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = location.pathname === to
            return (
              <button
                className={`nav-item ${active ? 'active' : ''}`}
                key={to}
                onClick={() => navigate(to)}
              >
                <Icon size={18} />
                {label}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="security-mini">
            <ShieldCheck size={16} />
            <span>工具白名单与审批闸门已启用</span>
          </div>
          <label className="role-picker">
            <span>演示角色</span>
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as DemoRole)}
              aria-label="选择演示角色"
            >
              <option value="viewer">viewer</option>
              <option value="operator">operator</option>
              <option value="admin">admin</option>
            </select>
            <small>{roleDescriptions[role]}</small>
          </label>
        </div>
      </aside>

      <main className="main-content">{children}</main>
    </div>
  )
}
