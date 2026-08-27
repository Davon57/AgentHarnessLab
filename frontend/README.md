# Harness Lab 前端

React + TypeScript + Vite 的教学控制台。它不试图把 Agent 隐藏起来，而是可视化任务编辑、运行状态、计划、结构化轨迹、记忆、人工审批和评测。

## 本地启动

```powershell
npm install
npm run dev
```

默认后端地址为 `http://localhost:8000`。如需修改，创建 `.env.local`：

```env
VITE_API_URL=http://localhost:8000
```

生产构建与静态检查：

```powershell
npm run build
npm run lint
```

## 目录

```text
src/
  api/         # FastAPI REST 客户端与错误边界
  components/  # 运行编辑器、轨迹、审批与布局
  pages/       # 实验台、运行、记忆、评测、架构和学习路径
  store/       # Zustand：当前角色与当前运行
  types/       # 前后端 API 契约
```

前端使用 React Router 管理学习视图、TanStack Query 获取服务器状态、Zustand 保存局部 UI 状态。所有敏感操作仍由后端的角色授权和审批接口最终裁决，前端的禁用状态只用于改善体验。
