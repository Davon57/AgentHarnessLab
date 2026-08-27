import {
  BadgeCheck,
  BookOpen,
  Bot,
  Brain,
  Braces,
  Bug,
  Cable,
  CheckSquare,
  FileCode2,
  FolderTree,
  GitBranch,
  Hand,
  HeartHandshake,
  KeyRound,
  ListChecks,
  Puzzle,
  Radar,
  Rocket,
  Shield,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

const chapters = [
  { title: '基础', description: '任务、状态机、确定性演示 Agent 的最小心智模型。', icon: BookOpen, href: '/' },
  { title: 'Agent 循环', description: '接收目标、规划、执行、验证和结束的闭环。', icon: Bot, href: '/' },
  { title: '规划与任务分解', description: '将单一目标展开为可追踪的计划步骤。', icon: ListChecks, href: '/' },
  { title: '上下文交付与压缩', description: '工作记忆、长期记忆和按需检索的边界。', icon: Brain, href: '/memory' },
  { title: '工具设计', description: '清晰输入输出、允许列表与最小权限工具。', icon: Wrench, href: '/' },
  { title: '技能与 MCP', description: '把提示词、工具组合封装为可插拔的技能。', icon: Puzzle, href: '/' },
  { title: '权限与授权', description: '用角色与审批闸门保护敏感操作。', icon: KeyRound, href: '/' },
  { title: '内存与状态', description: '区分运行时状态、项目状态和持久化记忆。', icon: Braces, href: '/memory' },
  { title: '任务运行器与编排', description: '让每次运行通过明确状态推进而非隐式流程。', icon: GitBranch, href: '/runs' },
  { title: '验证与 CI 集成', description: '使用可重复场景测试核心行为，并接入 CI。', icon: CheckSquare, href: '/evaluations' },
  { title: '可观察性与追踪', description: '记录每一步的阶段、输入摘要、输出摘要和结果。', icon: Radar, href: '/' },
  { title: '调试与开发者体验', description: '从结构化轨迹定位规划、工具与验证问题。', icon: Bug, href: '/' },
  { title: '人在回路中', description: '高影响工具暂停并向人请求可审计的决定。', icon: Hand, href: '/' },
  { title: '参考实现与教程', description: '按目录定位后端服务、前端视图和测试。', icon: FileCode2, href: '/architecture' },
  { title: '生成器与元框架', description: '将学习到的步骤固化为技能、模板和脚手架。', icon: Sparkles, href: '/architecture' },
  { title: '演示框架与相关集合', description: '使用无 API Key 的确定性行为安全地复现实验。', icon: Rocket, href: '/' },
  { title: '安全、沙箱与权限', description: '禁止任意 shell，限定工具能力并保留审批记录。', icon: Shield, href: '/architecture' },
  { title: '评估与验证', description: '用具名场景和分数将行为预期变成回归检查。', icon: BadgeCheck, href: '/evaluations' },
  { title: '模板与 Awesome 列表', description: '从运行模板和项目文档继续扩展自己的 Harness。', icon: FolderTree, href: '/architecture' },
  { title: '贡献', description: '保持小提交、补充测试，并为新技能记录安全边界。', icon: HeartHandshake, href: '/architecture' },
  { title: '协议与集成边界', description: '将外部集成固定在清晰的 API 与工具契约之后。', icon: Cable, href: '/architecture' },
]

export function LearnPage() {
  const navigate = useNavigate()

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">
            <BookOpen size={14} />
            Learning roadmap · 目录
          </p>
          <h1>从基础原语走到完整 Harness</h1>
          <p>每张卡片对应一个可在本项目中操作或定位的学习主题。建议按从左到右、从上到下的顺序探索。</p>
        </div>
      </header>

      <section className="learning-intro">
        <span>01</span>
        <div>
          <strong>先跑通一个确定性任务</strong>
          <p>理解状态、轨迹、审批与验证后，再把规则替换为真实 LLM 或外部 MCP 服务。</p>
        </div>
      </section>

      <section className="learning-grid">
        {chapters.map((chapter, index) => {
          const Icon = chapter.icon
          return (
            <button className="learning-card" key={chapter.title} onClick={() => navigate(chapter.href)}>
              <span className="chapter-number">{String(index + 1).padStart(2, '0')}</span>
              <span className="learning-icon">
                <Icon size={19} />
              </span>
              <h2>{chapter.title}</h2>
              <p>{chapter.description}</p>
              <span className="card-link">查看实现 →</span>
            </button>
          )
        })}
      </section>
    </div>
  )
}
