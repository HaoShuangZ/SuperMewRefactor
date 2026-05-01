# SuperMew Refactor

基于 [SuperMew](https://github.com/icey1287/SuperMew)（Agentic RAG 智能问答系统）的全栈重构版本。

原项目采用 Python FastAPI + 纯前端 Vue 3 CDN，本项目将其重构为 **Nest.js 后端 + Vue 3 + Vite + Element Plus 前端**，并补齐了完整的 Docker 容器化部署方案。

> **原项目地址**：https://github.com/icey1287/SuperMew

## 重构内容

### 后端（Nest.js）

| 模块 | 说明 |
|------|------|
| `auth` | JWT 鉴权、注册登录、RBAC 角色守卫（admin/user） |
| `chat` | 会话管理、消息存储（TypeORM + PostgreSQL） |
| `rag` | 混合检索（稠密 + BM25 稀疏）、Auto-merging Retriever、流式输出 |
| `document` | 文档上传/删除、三级分块（L1→L2→L3）、Multer 文件处理 |
| `embedding` | `@xenova/transformers` 本地稠密向量 + BM25 稀疏向量 |
| `milvus` | `@zilliz/milvus2-sdk-node` 混合 ANN 检索 + RRF 排序 |
| `user` | 用户实体、密码哈希（bcrypt）、角色管理 |

### 前端（Vue 3 + Element Plus）

| 页面 | 说明 |
|------|------|
| `Login` | 登录/注册，支持管理员邀请码 |
| `Layout` | 主布局：侧边栏会话列表 + 用户菜单 |
| `Chat` | 对话页面，Markdown 渲染 + 代码高亮 + RAG Trace 可视化 |
| `Documents` | 文档管理（仅管理员），拖拽上传 + 文档卡片网格 |

### 技术栈对比

| 层级 | 原项目 | 重构后 |
|------|--------|--------|
| 后端框架 | Python FastAPI | Nest.js (TypeScript) |
| ORM | SQLAlchemy | TypeORM |
| 前端框架 | Vue 3 CDN | Vue 3 + Vite + TypeScript |
| UI 组件 | 手写 CSS | Element Plus |
| 向量检索 | pymilvus (Python) | @zilliz/milvus2-sdk-node (JS) |
| Embedding | langchain-huggingface | @xenova/transformers |
| 状态管理 | 原生 reactive | Pinia |
| 路由 | 无（单页） | Vue Router |
| 部署 | 无 | Docker Compose 全栈 |

## 快速开始

### 本地开发

```bash
# 1. 克隆仓库
git clone https://github.com/HaoShuangZ/SuperMewRefactor.git
cd SuperMewRefactor

# 2. 启动基础设施（PostgreSQL + Redis + Milvus）
docker compose up -d postgres redis milvus-standalone

# 3. 配置后端环境变量
cp server/.env.example server/.env
# 编辑 server/.env，填入 ARK_API_KEY、MODEL、BASE_URL 等

# 4. 安装并启动后端
cd server
npm install
npm run start:dev

# 5. 安装并启动前端（新终端）
cd client
npm install
npm run dev
```

前端访问：`http://localhost:5173`
后端 API：`http://localhost:8000`

### Docker 一键部署

```bash
# 1. 配置环境变量
cp .env.example .env
# 编辑 .env 填入必要配置

# 2. 构建并启动全部服务
docker compose up -d --build

# 3. 查看状态
docker compose ps
```

访问：`http://localhost`（前端 Nginx）→ 自动代理 `/api` 到后端

### 端口说明

| 服务 | 端口 |
|------|------|
| 前端（Nginx） | 80 |
| 后端（Nest.js） | 8000 |
| PostgreSQL | 5432 |
| Redis | 6379 |
| Milvus | 19530 |
| Milvus 健康检查 | 9091 |
| MinIO API | 9000 |
| MinIO Console | 9001 |
| Attu（Milvus UI） | 3001 |

## 项目结构

```
SuperMewRefactor/
├── server/                     # Nest.js 后端
│   ├── src/
│   │   ├── auth/               # 认证模块（JWT + RBAC）
│   │   ├── chat/               # 会话与消息模块
│   │   ├── document/           # 文档管理模块
│   │   ├── embedding/          # 向量嵌入服务
│   │   ├── milvus/             # Milvus 向量数据库服务
│   │   ├── rag/                # RAG 检索增强生成核心
│   │   ├── user/               # 用户实体与服务
│   │   ├── app.module.ts       # 根模块
│   │   └── main.ts             # 应用入口
│   ├── package.json
│   ├── tsconfig.json
│   └── Dockerfile
├── client/                     # Vue 3 前端
│   ├── src/
│   │   ├── api/                # Axios 封装与接口定义
│   │   ├── router/             # Vue Router 路由配置
│   │   ├── stores/             # Pinia 状态管理（auth、chat）
│   │   ├── styles/             # 全局样式
│   │   ├── views/              # 页面组件（Login、Layout、Chat、Documents）
│   │   ├── App.vue             # 根组件
│   │   └── main.ts             # 应用入口
│   ├── package.json
│   ├── vite.config.ts
│   └── Dockerfile
├── docker-compose.yml          # 全栈容器编排
├── .env.example                # 环境变量模板
└── README.md
```

## 核心架构

### RAG 检索链路

```
用户提问
  → Embedding 稠密向量 + BM25 稀疏向量
  → Milvus Hybrid Search (ANN + SPARSE)
  → RRF 排序融合
  → Auto-merging Retriever（L3→L2→L1 父块合并）
  → LLM 生成回答（流式输出）
  → 前端打字机效果渲染 + RAG Trace 展示
```

### 三级分块策略

- **L1**（~1200 tokens）：大块上下文，用于 Auto-merge 最终合并
- **L2**（~600 tokens）：中间层，平衡上下文与精度
- **L3**（~300 tokens）：叶子节点，向量化写入 Milvus，用于检索召回

检索时优先召回 L3 叶子块，当同一父块下的召回数量达到阈值时，自动合并为上级父块，既保证召回精度又保留完整上下文。

### 认证与权限

- JWT Bearer Token 鉴权
- PBKDF2-SHA256 密码哈希
- RBAC 角色控制：`admin`（文档管理）/ `user`（仅聊天）
- 管理员邀请码注册机制

## 原项目关键特性（已保留）

- 混合检索：稠密向量 + BM25 稀疏向量，Milvus Hybrid Search + RRF 排序
- 双向降级：稀疏生成或 Hybrid 调用失败时自动降级为纯稠密检索
- 流式输出：SSE 逐 token 推送，前端打字机效果
- 会话记忆与摘要：自动摘要旧消息注入系统提示，维持上下文且控制 token
- RAG 过程可观测：检索、评分、重写与来源信息前端可展开查看
- Auto-merging Retriever：三级分块 + 自动父块合并

## 致谢

本项目基于 [icey1287/SuperMew](https://github.com/icey1287/SuperMew) 进行全栈重构，感谢原作者的 Agentic RAG 架构设计。
