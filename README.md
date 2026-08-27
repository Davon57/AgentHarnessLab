# Agent Harness Lab

一个刻意保持最小、但覆盖 Agent Harness 核心能力的全栈学习项目。学习者不需要 API Key：默认 Agent 是确定性的演示运行时，因此每次都能稳定复现「目标 → 规划 → 上下文 → 技能 → 工具 → 审批 → 验证 → 轨迹」。

项目主题不是通用聊天机器人，而是一个 **Agent 实验台**。你可以发起任务、观察每个执行阶段、触发写入审批、检查记忆如何被检索，并运行内置评测。

## 需求反讲与本项目边界

> 一位想学习 Agent Harness 的开发者，在本地实验一个任务时，需要看到 Agent 如何规划、携带上下文、调用受控工具、处理权限与人工确认，并用验证和轨迹判断运行是否可靠；他最关心的是一个足够小、可运行、可扩展且不依赖外部模型的参考实现。

为保持“最小化”而做出的默认决策：

- **单人实验台**：用 `viewer / operator / admin` 三个演示角色替代完整登录系统；后端仍是唯一的权限裁决点。
- **确定性 Demo Agent**：不接入真实 LLM，避免 API Key、成本和非确定性掩盖 Harness 的核心流程；真实模型只应替换 `app/agent.py` 中的规划与生成适配器。
- **受控模拟工具**：只提供静态研究、受限 note 写入和验证工具；不执行任意 shell、SQL 或文件系统命令。
- **SQLite 默认，PostgreSQL 可替换**：本地零配置；安装 PostgreSQL 可选依赖后，可通过 `DATABASE_URL` 切换到经典关系数据库。
- **同步可回放运行**：教学版在一次请求内完成确定性步骤；生产版可把运行器换成 Celery/RQ/Temporal 等后台队列，不改变 API 与状态机语义。

## 技术栈

- 前端：React、TypeScript、Vite、React Router、TanStack Query、Zustand、Lucide。
- 后端：Python 3.12、FastAPI、Pydantic、SQLAlchemy 2、Uvicorn。
- 数据：SQLite（默认）或 PostgreSQL（安装 `.[postgres]` 后通过环境变量切换）。
- 质量：pytest、FastAPI TestClient、TypeScript build、GitHub Actions。
- 开发与交付：npm、pip、Docker Compose（可选）。

## 快速启动

### 1. 启动 Python API

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -e ".[dev]"
uvicorn app.main:app --reload
```

API 文档位于 `http://localhost:8000/docs`。

### 2. 启动 React 实验台

另开一个终端：

```powershell
cd frontend
npm install
npm run dev
```

打开 `http://localhost:5079`。

> 此工作区当前未检测到 Python 运行时。代码和依赖声明已经就绪；安装 Python 3.12+ 后执行上面的后端命令即可。

### 3. 可选：用 Docker Compose 启动经典三层栈

安装 Docker Desktop 后，在项目根目录执行：

```powershell
docker compose up --build
```

这会启动 PostgreSQL、FastAPI 和 Nginx 托管的 React 前端。前端为 `http://localhost:5079`，API 文档为 `http://localhost:8000/docs`。仅用于本地演示的 PostgreSQL 密码默认值是 `local-dev-only`；启动前可通过 `POSTGRES_PASSWORD` 环境变量覆盖。

## 推荐学习路线

1. 在「实验台」运行“安全调研”，观察计划、上下文组装、技能选择、工具调用和验证轨迹。
2. 运行“写入审批”，Agent 会在 `awaiting_approval` 状态暂停。批准或拒绝后比较两条轨迹。
3. 切换为 `viewer` 并再次尝试运行，观察前端提示与后端 `403` 权限保护的差别。
4. 在「记忆库」新增一条事实，再启动任务，观察 context 阶段的检索摘要。
5. 在「评测中心」运行内置场景；它覆盖常规运行、写操作审批和权限拒绝。
6. 在「架构地图」与「学习路径」中，将每个概念定位到实际 API、服务或页面。

## 能力覆盖

### 运行时设计原语

- **Agent 循环**：结构化的 `receive → plan → context → skill → tool → validate → finish` 状态链。
- **规划与任务分解**：每次运行将规划决策写入结构化 trace；前端由阶段轨迹呈现可读的执行计划，而不是只显示最终文本。
- **上下文交付与压缩**：区分工作状态和持久记忆，只传递当前目标相关的摘要。
- **工具设计**：工具注册表带有描述、权限级别、审批要求和沙箱策略。
- **技能与 MCP 思路**：技能是提示词提示与允许工具的组合；外部 MCP 应置于同一受控工具边界之后。
- **权限与授权**：演示角色从请求头进入，写入与审批操作在后端验证。
- **内存与状态**：运行、轨迹、审批、记忆和评测均被建模并持久化。
- **任务运行器与编排**：运行状态显式化；等待确认不是“卡住”，而是可恢复的业务状态。
- **验证与 CI**：运行结束前执行确定性验证，测试和 CI 覆盖关键契约。
- **可观察性与追踪**：每个阶段产生带时间、输入/输出摘要和状态的 `TraceEvent`。
- **调试与开发者体验**：前端可回放轨迹，错误会在 API 响应和测试中保留上下文。
- **人在回路中**：高影响的 `write_note` 只能在人工决定后继续。

### 参考实现周边

- **教程 / 模板 / 生成器思路**：前端内置任务模板和按概念组织的学习路径。
- **演示框架**：Demo Agent 无网络、无模型、可重复运行。
- **安全、沙箱与权限**：不提供任意命令执行能力；工具采用允许列表、最小权限和审批记录。
- **评估与验证**：评测 API 与 pytest 场景可作为更大评测集的起点。
- **相关集合与贡献**：架构地图提供每项能力的落点；新增技能时应同时新增工具边界、测试和评测场景。

## 项目结构

```text
agentHarness/
├─ frontend/                 # React 可视化实验台
│  └─ src/
│     ├─ api/                # REST 客户端
│     ├─ components/         # 编辑器、轨迹、审批、布局
│     ├─ pages/              # 6 个学习视图
│     ├─ store/              # 当前角色、当前运行
│     └─ types/              # API 契约
├─ backend/                  # FastAPI Harness 服务
│  ├─ app/
│  │  ├─ main.py             # REST 路由、生命周期与 CORS
│  │  ├─ agent.py            # Agent 运行器、工具与状态机
│  │  ├─ models.py           # SQLAlchemy 实体
│  │  ├─ schemas.py          # Pydantic 契约
│  │  ├─ catalog.py          # 技能、工具与架构映射
│  │  └─ evaluations.py      # 内置评测
│  └─ tests/
└─ .github/workflows/ci.yml  # 前后端独立检查
```

## 验证命令

```powershell
# 前端
cd frontend
npm run build
npm run lint

# 后端
cd backend
python -m pytest
```

## 从演示版扩展到生产版

先保持现有 API 契约与状态机，再逐项替换：

1. 在 `app/agent.py` 的确定性选择器处接入模型提供商，并把模型输入/输出摘要继续写入 TraceEvent。
2. 将工具注册表对接 MCP 客户端，但为每个服务声明 OAuth/API Key 范围、超时、重试和审批规则。
3. 使用 PostgreSQL、Redis 与后台队列承载并发运行。
4. 将演示角色替换为真实 OIDC/JWT 鉴权和数据库权限模型。
5. 在隔离容器或远程沙箱内运行任何需要执行代码的工具；绝不因为“Agent 需要能力”而暴露宿主机 shell。
6. 扩充评测数据集、对抗性输入和成本/延迟指标，并纳入发布门禁。
