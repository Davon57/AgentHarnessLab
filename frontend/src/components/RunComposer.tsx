import { useState, type FormEvent } from 'react'
import { ArrowRight, Play, Sparkles } from 'lucide-react'

import type { DemoRole, Skill } from '../types/harness'

interface RunComposerProps {
  skills: Skill[]
  role: DemoRole
  isSubmitting: boolean
  onSubmit: (input: { goal: string; profile: string; skill_ids: string[] }) => void
}

const templates = [
  {
    label: '安全调研',
    goal: '调研如何为一个学习型 Agent Harness 设计安全的工具调用流程，并给出 3 条建议。',
  },
  {
    label: '写入审批',
    goal: '将本次实验结论保存为一条项目 note，内容是：所有写入操作都必须经过人工确认。',
  },
  {
    label: '故障复盘',
    goal: '分析一次工具调用超时的原因，并输出可执行的调试清单。',
  },
]

export function RunComposer({ skills, role, isSubmitting, onSubmit }: RunComposerProps) {
  const [goal, setGoal] = useState(templates[0].goal)
  const [profile, setProfile] = useState('balanced')
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])

  const canRun = role !== 'viewer' && goal.trim().length > 0 && !isSubmitting

  function toggleSkill(id: string) {
    setSelectedSkills((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    )
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canRun) return
    onSubmit({ goal: goal.trim(), profile, skill_ids: selectedSkills })
  }

  return (
    <section className="composer-card panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            <Sparkles size={14} />
            任务编辑器
          </p>
          <h1>启动一次可观察的 Agent 运行</h1>
          <p className="section-description">
            输入目标，选择工作档位和技能。运行时会将计划、上下文、工具、审批与验证逐步写入轨迹。
          </p>
        </div>
        <span className="demo-chip">确定性 Demo Agent</span>
      </div>

      <form onSubmit={submit}>
        <label className="field-label" htmlFor="agent-goal">
          任务目标
        </label>
        <textarea
          id="agent-goal"
          value={goal}
          onChange={(event) => setGoal(event.target.value)}
          rows={4}
          placeholder="例如：调研一个主题，并将结论保存为 note"
        />

        <div className="template-row" aria-label="任务模板">
          {templates.map((template) => (
            <button
              type="button"
              key={template.label}
              className="template-button"
              onClick={() => setGoal(template.goal)}
            >
              {template.label}
              <ArrowRight size={14} />
            </button>
          ))}
        </div>

        <div className="composer-options">
          <div>
            <span className="field-label">运行档位</span>
            <div className="segmented-control" role="group" aria-label="运行档位">
              {[
                ['fast', '快速'],
                ['balanced', '均衡'],
                ['strict', '严格'],
              ].map(([value, label]) => (
                <button
                  type="button"
                  key={value}
                  className={profile === value ? 'selected' : ''}
                  onClick={() => setProfile(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="skill-selector">
            <span className="field-label">挂载技能</span>
            <div className="skill-chips">
              {skills.map((skill) => (
                <button
                  type="button"
                  key={skill.id}
                  className={selectedSkills.includes(skill.id) ? 'selected' : ''}
                  title={skill.description}
                  onClick={() => toggleSkill(skill.id)}
                >
                  {skill.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="composer-submit">
          {role === 'viewer' ? (
            <p className="permission-hint">viewer 只能观察，请切换为 operator 或 admin 才能启动任务。</p>
          ) : (
            <p className="permission-hint">包含“保存 / 写入 / 记录 / note”的目标会自动触发人工审批闸门。</p>
          )}
          <button className="primary-button" type="submit" disabled={!canRun}>
            <Play size={16} fill="currentColor" />
            {isSubmitting ? '正在创建运行…' : '运行 Agent'}
          </button>
        </div>
      </form>
    </section>
  )
}
