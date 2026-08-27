"""Static lesson, skill, tool, and architecture catalog for frontend clients."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any


@dataclass(frozen=True, slots=True)
class ToolDefinition:
    """A deliberately small allowlisted tool contract."""

    id: str
    name: str
    description: str
    permission_level: str
    requires_approval: bool
    sandbox_policy: str


@dataclass(frozen=True, slots=True)
class SkillDefinition:
    """A learning-oriented capability the deterministic loop can select."""

    id: str
    name: str
    description: str


TOOL_DEFINITIONS: tuple[ToolDefinition, ...] = (
    ToolDefinition(
        id="read_memory",
        name="读取记忆",
        description="读取数量受限、按时间排序的数据库记忆摘要。",
        permission_level="read",
        requires_approval=False,
        sandbox_policy=(
            "只读 SQLAlchemy 查询，仅限 MemoryItem；"
            "不访问 shell、网络或文件系统。"
        ),
    ),
    ToolDefinition(
        id="search_catalog",
        name="查询学习目录",
        description="返回进程内固定的学习目录与工具注册表。",
        permission_level="read",
        requires_approval=False,
        sandbox_policy=(
            "只进行内存中的允许列表查询；"
            "不访问 shell、网络或文件系统。"
        ),
    ),
    ToolDefinition(
        id="write_note",
        name="写入实验笔记",
        description="在人工批准后创建一条数据库内的演示笔记。",
        permission_level="write",
        requires_approval=True,
        sandbox_policy=(
            "只有 ApprovalRequest 获批后才允许在事务中插入 MemoryItem；"
            "不访问 shell、网络或文件系统。"
        ),
    ),
)

TOOL_BY_ID: dict[str, ToolDefinition] = {tool.id: tool for tool in TOOL_DEFINITIONS}

SKILL_DEFINITIONS: tuple[SkillDefinition, ...] = (
    SkillDefinition(
        id="explain-and-summarize",
        name="解释与总结",
        description="基于只读上下文生成确定性的学习结论。",
    ),
    SkillDefinition(
        id="catalog-navigation",
        name="目录导航",
        description="安全检查固定的学习主题与工具目录。",
    ),
    SkillDefinition(
        id="safe-note-taking",
        name="安全笔记",
        description="请求经人工确认的数据库笔记写入。",
    ),
)

SKILL_BY_ID: dict[str, SkillDefinition] = {
    skill.id: skill for skill in SKILL_DEFINITIONS
}


def catalog_payload() -> dict[str, Any]:
    """Return a JSON-ready, versioned discovery contract."""

    return {
        "version": "v1",
        "lessons": [
            {
                "id": "agent-loop",
                "title": "确定性 Agent 循环",
                "outcome": "观察 receive → plan → context → select skill → tool → validate → finish 的完整状态流转。",
            },
            {
                "id": "human-in-the-loop",
                "title": "人在回路中",
                "outcome": "让写入操作暂停，直到操作员明确批准或拒绝。",
            },
            {
                "id": "traceability",
                "title": "结构化追踪",
                "outcome": "检查每次运行带时间戳的输入摘要、输出摘要、阶段与状态。",
            },
            {
                "id": "evaluation",
                "title": "确定性评测",
                "outcome": "无需调用模型提供商即可持久化可重复的行为检查。",
            },
        ],
        "tools": [asdict(tool) for tool in TOOL_DEFINITIONS],
        "skills": [asdict(skill) for skill in SKILL_DEFINITIONS],
        "security": {
            "role_header": "X-Demo-Role",
            "roles": ["viewer", "operator", "admin"],
            "approval_required_for": ["write_note"],
            "arbitrary_execution": "forbidden",
        },
        "principles": [
            "只能选择固定且位于允许列表中的工具。",
            "敏感写入必须先生成可持久化的审批请求。",
            "演示工具绝不执行 shell 命令或任意文件系统操作。",
            "每一次状态流转都会写入结构化 TraceEvent。",
        ],
    }


def architecture_payload() -> dict[str, Any]:
    """Map learning topics to concrete implementation locations."""

    return {
        "version": "v1",
        "topics": [
            {
                "topic": "基础",
                "capability": "用显式运行状态与确定性输入输出建立最小心智模型。",
                "implementation": ["app/models.py: AgentRun", "README.md"],
                "status": "implemented",
            },
            {
                "topic": "Agent 循环",
                "capability": "固定执行接收、规划、上下文、技能、工具、验证与完成阶段。",
                "implementation": ["app/agent.py: _execute_initial_loop"],
                "status": "implemented",
            },
            {
                "topic": "规划与任务分解",
                "capability": "将目标、工具选择与审批要求拆解为可追踪的 plan 阶段。",
                "implementation": ["app/agent.py: plan TraceEvent", "frontend: TraceTimeline"],
                "status": "demo",
            },
            {
                "topic": "上下文交付与压缩",
                "capability": "每次最多检索三条记忆，避免历史无限膨胀。",
                "implementation": ["app/agent.py: _retrieve_context"],
                "status": "implemented",
            },
            {
                "topic": "工具设计",
                "capability": "工具声明输入边界、权限等级、审批要求和沙箱策略。",
                "implementation": ["app/catalog.py: TOOL_DEFINITIONS"],
                "status": "implemented",
            },
            {
                "topic": "技能与 MCP",
                "capability": "将可选技能与允许工具解耦；真实 MCP 可替换为同一注册表后的适配器。",
                "implementation": ["app/catalog.py: SKILL_DEFINITIONS", "app/agent.py: _select_skill"],
                "status": "demo",
            },
            {
                "topic": "权限与授权",
                "capability": "viewer / operator / admin 在后端执行最小权限检查。",
                "implementation": ["app/security.py", "app/main.py"],
                "status": "implemented",
            },
            {
                "topic": "内存与状态",
                "capability": "分离运行、审批、轨迹、记忆与评测等持久化状态。",
                "implementation": ["app/models.py", "app/database.py"],
                "status": "implemented",
            },
            {
                "topic": "任务运行器与编排",
                "capability": "任务以状态机推进；审批等待是可恢复状态而非阻塞错误。",
                "implementation": ["app/agent.py: create_and_execute_run", "app/agent.py: resolve_approval"],
                "status": "implemented",
            },
            {
                "topic": "验证与 CI 集成",
                "capability": "运行前后使用确定性验证，pytest 与前端构建在 CI 中独立运行。",
                "implementation": ["app/agent.py: _finish_success", "tests/test_api.py", ".github/workflows/ci.yml"],
                "status": "implemented",
            },
            {
                "topic": "可观察性与追踪",
                "capability": "每一个状态变更均保存带顺序、时间、输入摘要和输出摘要的事件。",
                "implementation": ["app/models.py: TraceEvent", "app/agent.py: _add_trace"],
                "status": "implemented",
            },
            {
                "topic": "调试与开发者体验",
                "capability": "前端回放结构化轨迹，测试保护可观测的行为契约。",
                "implementation": ["frontend: TraceTimeline", "tests/test_api.py"],
                "status": "implemented",
            },
            {
                "topic": "人在回路中",
                "capability": "敏感写入暂停并生成持久化 ApprovalRequest，由人继续或终止。",
                "implementation": ["app/models.py: ApprovalRequest", "app/agent.py: resolve_approval"],
                "status": "implemented",
            },
            {
                "topic": "参考实现与教程",
                "capability": "用可运行 API、界面、测试和学习路线替代抽象描述。",
                "implementation": ["README.md", "backend/README.md", "frontend/src/pages/LearnPage.tsx"],
                "status": "implemented",
            },
            {
                "topic": "生成器与元框架",
                "capability": "任务模板与技能注册表是从演示流程生成新实验的最小起点。",
                "implementation": ["frontend: RunComposer", "app/catalog.py"],
                "status": "demo",
            },
            {
                "topic": "演示框架与相关集合",
                "capability": "无 API Key、无网络的确定性运行可稳定演示和比较 Harness 行为。",
                "implementation": ["app/agent.py", "app/seed.py"],
                "status": "implemented",
            },
            {
                "topic": "安全、沙箱与权限",
                "capability": "不允许任意 shell、网络或文件系统执行；可变工具必须经审批。",
                "implementation": ["app/catalog.py", "app/agent.py", "app/security.py"],
                "status": "implemented",
            },
            {
                "topic": "评估与验证",
                "capability": "内置只读、等待审批、拒绝写入、批准写入四类可持久化评测。",
                "implementation": ["app/evaluations.py", "app/models.py: EvaluationResult"],
                "status": "implemented",
            },
            {
                "topic": "模板、Awesome 列表与贡献",
                "capability": "项目文档提供实验模板、扩展路线和安全贡献检查清单。",
                "implementation": ["README.md", "CONTRIBUTING.md"],
                "status": "demo",
            },
            {
                "topic": "真实 LLM 提供商",
                "capability": "应只替换受控的规划与生成适配器，继续复用既有状态机和工具边界。",
                "implementation": ["app/agent.py（明确扩展点）"],
                "status": "extension",
            },
        ],
    }
