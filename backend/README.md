# Agent Harness Lab Backend

这是一个最小、可运行的 FastAPI 教学后端，用来观察 Agent Harness 的完整闭环：

`receive → plan → context → select skill → tool → validate → finish`

实现的是确定性演示 Agent，不调用任何真实 LLM、模型提供商或网络服务，因此不需要 API Key。真实模型接入目前**尚未实现**；`app/agent.py` 中的确定性选择与模拟工具是未来替换为模型适配器的明确扩展点。

## 前置条件

- Windows 上已安装 Python 3.12。
- 当前工作目录为本 `backend` 目录。

本项目当前环境未预装 Python 运行时，因此请在安装 Python 3.12 后再执行下面的命令。

## Windows 快速开始

PowerShell：

```powershell
cd E:\davon-project\agentHarness\backend
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

启动后可访问：

- 健康检查：`http://127.0.0.1:8000/api/health`
- OpenAPI 文档：`http://127.0.0.1:8000/docs`

在另一个已激活虚拟环境的 PowerShell 中运行测试：

```powershell
cd E:\davon-project\agentHarness\backend
pytest
```

测试使用 FastAPI `TestClient` 和内存 SQLite，不依赖网络或 API Key。

## 配置

- `DATABASE_URL`：可选，默认 `sqlite:///./agent_harness_lab.db`。使用 PostgreSQL 时先安装 `python -m pip install -e ".[postgres]"`，再设置 `postgresql+psycopg://...` URL。
- `CORS_ORIGINS`：可选，逗号分隔；默认允许 Vite 前端的 `http://localhost:5079` 与 `http://127.0.0.1:5079`。

例如在 PowerShell 中覆盖数据库位置：

```powershell
$env:DATABASE_URL = "sqlite:///./local-demo.db"
uvicorn app.main:app --reload
```

每次应用启动都会建表，并按固定 ID 补充缺失的演示记忆与一个只读演示运行；已有 seed 数据不会重复插入。

## 演示安全边界

工具是代码内定义的允许列表，前端不能提交任意工具名：

- `read_memory`：只读查询 `MemoryItem`。
- `search_catalog`：只读访问进程内静态目录。
- `write_note`：只有获批后才会在 SQLite 中插入一条 `MemoryItem`。

每个工具定义都带有权限等级、是否需要审批以及沙箱策略。演示代码不会执行任意 shell 命令、任意文件系统命令或网络请求；用户目标也绝不会被解释为命令或文件路径。

## 简易角色

通过请求头 `X-Demo-Role` 传入角色：

- `viewer`：默认值，只能读取。
- `operator`：可创建运行、创建记忆、审批或拒绝、运行评测。
- `admin`：拥有 `operator` 的全部权限。

未知角色、以及 `viewer` 发起写操作时，接口返回 HTTP `403`。这是本地教学用授权示例，不是生产级身份认证方案。

## REST 合同（v1）

所有接口前缀均为 `/api`，返回 JSON。运行 ID、审批 ID、记忆 ID 与评测 ID 都是服务端生成的 UUID；客户端应把它们视为不透明字符串。

- `GET /api/health`
  - 返回应用和数据库状态，以及 UTC 时间戳。

- `GET /api/catalog`
  - 返回 `lessons`、`tools`、`skills`、`security` 与 `principles`。
  - 每个工具包含 `permission_level`、`requires_approval` 与 `sandbox_policy`。

- `GET /api/architecture`
  - 返回学习主题到代码位置和实现状态的映射。

- `GET /api/runs`
  - 返回所有运行，每项包含有序 `traces` 和 `approvals`。

- `POST /api/runs`
  - 需要 `X-Demo-Role: operator` 或 `admin`。
  - 请求体至少包含 `goal`、`profile`、`skill_ids`：

```json
{
  "goal": "Explain the safety principle from memory.",
  "profile": "student",
  "skill_ids": ["explain-and-summarize"]
}
```

  - 普通只读目标直接返回 `status: "completed"`，且 trace 包含七个教学阶段。
  - 目标包含 `save`、`write`、`record`、`note`、`保存`、`写入`、`记录`、`笔记` 或 `写` 等显式写意图时，返回 `status: "awaiting_approval"`，并带一个 pending `approvals` 项。

- `GET /api/runs/{run_id}`
  - 返回单个运行、完整结构化 trace 和审批记录；不存在时返回 `404`。

- `POST /api/runs/{run_id}/approvals/{approval_id}`
  - 需要 `X-Demo-Role: operator` 或 `admin`。
  - 请求体为：

```json
{
  "approved": true
}
```

  - `true` 会继续执行数据库沙箱中的 `write_note`，再进入 `validate` 和 `finish`，最终为 `completed`。
  - `false` 会标记审批和运行为 `rejected`，且不会写入记忆。
  - 非 pending 审批返回 `409`。

- `GET /api/memories`
  - 返回所有数据库记忆。

- `POST /api/memories`
  - 需要 `operator` 或 `admin`。
  - 请求体：`key`、`content`，以及可选的 `scope`。

- `GET /api/evaluations`
  - 返回已持久化的评测结果。

- `POST /api/evaluations/run`
  - 需要 `operator` 或 `admin`。
  - 运行并持久化内置行为评测：只读完成、写操作等待审批、拒绝不写入、批准后完成并写入。

## 目录说明

- `app/main.py`：FastAPI 路由、CORS、生命周期与 REST 合同。
- `app/models.py`：SQLAlchemy 2 持久化模型。
- `app/agent.py`：确定性状态机、允许列表工具和结构化 trace。
- `app/security.py`：`X-Demo-Role` 角色检查。
- `app/evaluations.py`：持久化的内置评测。
- `app/seed.py`：可重复执行的启动演示数据。
- `tests/`：无网络的 API 合同测试。
