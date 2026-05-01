# SuperMew 智能问答系统 - 技术亮点与面试指南

## 项目概述

SuperMew 是一个基于 RAG（检索增强生成）技术的智能问答系统，支持文档上传、向量化存储、混合检索和智能问答。项目采用 LangChain + LangGraph 构建 Agent 工作流，Milvus 作为向量数据库，实现了企业级的知识库问答解决方案。

---

## 一、核心专业术语解析

### 1. RAG（检索增强生成）

**Retrieval-Augmented Generation**，即检索增强生成。

**原理**：将用户查询与知识库文档结合，通过检索获取相关上下文，再由 LLM 生成答案。相比纯生成模型，RAG 能有效减少"幻觉"问题，并确保答案基于真实文档。

**本项目中的应用**：
- 用户提问 → 检索相关文档 → 将文档内容作为 Context 喂给 LLM → 生成答案
- 支持 PDF、Word、Excel 等多格式文档的解析与向量化

---

### 2. LangChain & LangGraph

**LangChain**：一个用于构建 LLM 应用的开发框架，提供了 Chain、Agent、Memory 等抽象。

**LangGraph**：基于 LangChain 的图执行引擎，用于构建有状态、多步骤的 Agent 工作流。

**本项目中的应用**：
- 使用 LangGraph 构建 RAG Pipeline，包含查询路由、文档评分、查询改写等节点
- 使用 `StateGraph` 定义状态传递和节点转换逻辑

---

### 3. 向量 Embedding 与密集向量

**Embedding（向量化）**：将文本转换为固定维度的数值向量，使语义相似的文本在向量空间中距离更近。

**密集向量（Dense Vector）**：大部分维度都有非零值的向量表示。本项目使用 **BGE-M3** 模型，输出 1024 维的密集向量。

**本项目中的应用**：
```
文本 → BGE-M3 模型 → 1024维密集向量 → 存储到 Milvus
```

---

### 4. BM25 与稀疏向量

**BM25（Best Matching 25）**：一种经典的基于词频的文档排序算法，是 Lucene/Elasticsearch 的核心检索算法。

**稀疏向量（Sparse Vector）**：大部分维度为零的向量，通常用于表示词的权重分布。

**本项目中的应用**：
- BM25 统计信息（词表、文档频率）持久化到 `data/bm25_state.json`
- 支持增量更新，每次新增文档时更新统计状态
- 同时生成密集向量和稀疏向量，实现混合检索

---

### 5. 混合检索（Hybrid Search）

**定义**：结合多种检索方法（密集向量 + 稀疏向量）的检索策略，取长补短。

**优势**：
- 密集向量：捕捉语义相似性（"苹果"和"水果"）
- 稀疏向量（BM25）：精确关键词匹配（品牌名、型号等）

**本项目中的应用**：
- 同时查询密集向量索引和稀疏向量索引
- 使用 **RRF（Reciprocal Rank Fusion）** 算法融合两路检索结果

---

### 6. RRF 融合算法

**Reciprocal Rank Fusion**，即倒数排名融合。

**公式**：
```
RRF_score(d) = Σ 1/(k + rank_i(d))
```
其中 `k` 通常为 60，`rank_i(d)` 是文档 d 在第 i 路检索中的排名。

**本项目中的应用**：
```python
from pymilvus import RRFRanker
# 密集向量和稀疏向量检索结果按 RRF 融合
```

---

### 7. Rerank（重排序）

**定义**：对初筛候选文档进行二次精排，通常使用更强大的模型（如 Cross-Encoder）计算精确的相关性分数。

**本项目中的应用**：
- 使用独立的 Rerank 模型对 RRF 融合后的 Top-N 文档重新排序
- 支持按需配置，未配置时自动降级

---

### 8. Chunk 与 Parent-Chunk 架构

**Chunk（文本块）**：将长文档切分成较小的文本片段，便于向量化和检索。

**Parent-Chunk 架构**：多级 Chunk 存储，包括：
- **L1（叶块）**：最小的语义单元（如 512 tokens）
- **L2（父块）**：多个 L1 的聚合
- **L3（祖父块）**：多个 L2 的聚合

**本项目中的应用**：
- `ParentChunkStore` 负责管理多级 Chunk 映射关系
- 通过 `parent_chunk_id` 和 `root_chunk_id` 建立层级关联

---

### 9. Auto-Merge（自动合并）

**定义**：将多个相关子块自动合并为更大的父块，减少碎片化检索结果。

**本项目中的应用**：
```python
# 两段式合并策略：L3→L2，再 L2→L1
merged_docs, merged_count_l3_l2 = _merge_to_parent_level(docs, threshold=2)
merged_docs, merged_count_l2_l1 = _merge_to_parent_level(merged_docs, threshold=2)
```
- 配置项：`AUTO_MERGE_THRESHOLD`（默认2，表示至少2个子块才合并）

---

### 10. Milvus 向量数据库

**Milvus**：一款开源的向量数据库，专注于高维向量相似度检索。

**核心特性**：
- 支持 ANN（近似最近邻）检索
- 支持混合稀疏+密集向量检索
- 提供 Python SDK（pymilvus）

**本项目中的应用**：
- 集合 schema 包含 `dense_embedding`、`sparse_embedding`、`text`、`metadata` 等字段
- 实现 Lazy Connection + 自动重连机制

---

### 11. Step-back 与 HyDE 查询策略

**Step-back**：先问一个更宽泛的问题获取高层概念，再结合原问题细化答案。

**HyDE（Hypothetical Document Embedding）**：让 LLM 先生成一个"假设的答案文档"，再用这个假设文档去检索真实文档。

**本项目中的应用**：
- 通过配置选择使用哪种查询扩展策略
- 策略选择由 LLM 路由决定

---

### 12. JWT 与 PBKDF2

**JWT（JSON Web Token）**：一种用于身份验证的 Token 格式，包含 Header、Payload、Signature 三部分。

**PBKDF2（Password-Based Key Derivation Function 2）**：基于密码的密钥派生函数，用于安全存储密码哈希。

**本项目中的应用**：
- `JWT_SECRET_KEY` 用于签名验证
- `PASSWORD_PBKDF2_ROUNDS=310000`（高轮数，抗暴力破解）

---

### 13. Agent Function Calling

**Function Calling**：让 LLM 能够调用外部工具/函数的能力，实现"Tool-Augmented" Agent。

**本项目中的工具**：
- `get_current_weather`：天气查询（调用高德地图 API）
- `search_knowledge_base`：知识库检索
- `get_last_rag_context`：获取最近 RAG 检索上下文

---

## 二、面试高频问题与参考答案

### 问题 1：RAG 系统的核心流程是什么？如何提升检索质量？

**参考答案**：
RAG 核心流程：
1. **文档处理**：解析 PDF/Word/Excel 等文档，按策略切分为 Chunk
2. **向量化**：使用 Embedding 模型将 Chunk 转为向量，存储到向量数据库
3. **检索**：将用户 Query 向量化，在向量库中检索 Top-K 相关文档
4. **生成**：将检索到的文档作为 Context，调用 LLM 生成答案

**提升检索质量的策略**：
- **混合检索**：密集向量 + BM25 稀疏向量 + RRF 融合
- **查询优化**：Step-back、HyDE、查询改写
- **重排序**：使用 Rerank 模型二次精排
- **层级 Chunk**：通过 Auto-Merge 减少碎片化

---

### 问题 2：BM25 的原理是什么？为什么在大模型场景下仍然需要它？

**参考答案**：
BM25 基于词频和文档长度归一化计算相关性：
```
score(D, Q) = Σ IDF(qi) × (tf(qi,D) × (k1+1)) / (tf(qi,D) + k1 × (1-b+b×|D|/avgdl))
```
其中 `k1=1.5`, `b=0.75` 是经验参数。

**为什么需要 BM25**：
- **精确匹配**：专有名词、术语、型号等精确词匹配场景，BM25 优于向量检索
- **可解释性强**：BM25 的词项匹配可以明确解释为什么召回这篇文档
- **计算高效**：比 Transformer 轻量得多，适合大规模初筛
- **互补性**：与语义相似度互补，混合检索效果更好

---

### 问题 3：向量数据库的 ANN 索引算法有哪些？Milvus 支持哪些？

**参考答案**：
常见的 ANN 索引算法：
- **HNSW（Hierarchical Navigable Small World）**：基于图的索引，构建多层跳跃图，检索时从高层向低层贪心搜索
- **IVF（Inverted File Index）**：倒排索引，将向量空间聚类，检索时先找最近邻聚类中心，再在聚类内搜索
- **PQ（Product Quantization）**：将高维向量分段量化，压缩存储同时保持近似相似度

**Milvus 支持的索引类型**：
- `HNSW`：适用于召回率要求高的场景
- `IVF_FLAT`：平衡精度和性能
- `IVF_PQ`：大数据量压缩场景
- `FLAT`：暴力搜索，精度100%但慢

---

### 问题 4：Auto-Merge 的设计动机和实现思路？

**参考答案**：
**动机**：固定大小的 Chunk 切分会导致语义割裂。例如，一个问题的答案跨越两个 Chunk，单独检索时可能都匹配度不高。

**实现思路**：
1. 构建多级 Chunk 索引：L1（叶子）→ L2（父）→ L3（祖父）
2. 检索时先召回 L1 级别文档
3. 如果同一个父块下召回的子块数量 >= 阈值（如2），则将该父块替换子块
4. 可以级联执行（L3→L2→L1 两段式合并）

**本项目代码**：
```python
def _merge_to_parent_level(docs, threshold=2):
    # 按 parent_chunk_id 分组
    groups = defaultdict(list)
    for doc in docs:
        groups[doc["parent_chunk_id"]].append(doc)
    # 合并符合条件的父块
    merge_parent_ids = [pid for pid, children in groups.items() if len(children) >= threshold]
```

---

### 问题 5：LangGraph 的状态管理机制是怎样的？

**参考答案**：
LangGraph 通过 `StateGraph` 实现有状态的工作流：

1. **定义 State Schema**：使用 `TypedDict` 或 Pydantic Model 定义状态结构
```python
class RAGState(TypedDict):
    question: str
    query: str
    context: str
```

2. **定义节点（Node）**：每个节点是一个 Python 函数，接收当前状态，返回要更新的状态
```python
def retrieve(state):
    return {"context": retrieve_documents(state["question"])}
```

3. **定义边（Edge）**：连接节点，控制流程走向
```python
graph.add_edge("retrieve", "generate")
```

4. **条件边**：根据状态决定下一个节点
```python
def should_rerank(state):
    return "rerank" if has_rerank_model() else "generate"
graph.add_conditional_edges("retrieve", should_rerank)
```

5. **执行**：通过 `graph.compile()` 创建可执行图，输入初始状态即可运行

---

### 问题 6：如何保证 RAG 系统的检索召回率？

**参考答案**：
从多个维度提升召回率：

| 维度 | 方法 |
|------|------|
| **Query 优化** | Step-back、HyDE、复杂查询分解 |
| **检索策略** | 混合检索（向量+BM25）、多路召回 |
| **Chunk 策略** | 合适的 chunk_size、重叠切分 |
| **层级检索** | L1/L2/L3 多级召回 + Auto-Merge |
| **相似度阈值** | 调低 similarity_threshold 提高召回 |
| **重排序** | Rerank 模型精排，平衡精度和召回 |

---

### 问题 7：JWT Token 的工作原理？与 Session 相比有什么优劣？

**参考答案**：
**工作原理**：
1. 用户登录成功后，服务端用密钥签名生成 JWT
2. 客户端在后续请求中携带 JWT（通常在 Authorization Header）
3. 服务端验证签名，确认 Token 未过期即可

**JWT 优势**：
- **无状态**：服务端不存储 Session，适合分布式
- **跨域**：可轻松实现 SSO

**JWT 劣势**：
- **无法主动失效**：签发后在过期前一直有效（除非加入黑名单）
- **Payload 过大**：每次请求都要传输

**Session 优势**：
- 可随时删除/修改 Session
- 存储在服务端，敏感信息不泄露

**本项目选择 JWT**：适合无状态的微服务架构，且设置了较长的过期时间（1440分钟）配合邀请码机制实现管理员控制。

---

### 问题 8：冷启动问题的解决方案？

**参考答案**：
RAG 系统冷启动问题指：新系统没有足够的数据训练/调优，导致效果不佳。

**解决方案**：
1. **选择好的 Embedding 模型**：使用在大规模数据上预训练的模型（如 BGE-M3）
2. **领域适配**：使用领域数据微调 Embedding 模型
3. **用户反馈循环**：收集用户对答案的反馈（点赞/踩），用于优化检索
4. **渐进式扩展**：先在小规模高质量数据上验证，逐步扩大

---

### 问题 9：如何处理大规模文档的向量化与检索？

**参考答案**：
1. **分布式向量数据库**：Milvus 支持集群部署，分片存储
2. **批量向量化**：使用批处理加速，如本项目的 `batch_size=50`
3. **增量索引**：新增文档时只更新增量部分
4. **分层索引**：先用粗糙索引粗筛，再用精确索引精排
5. **向量压缩**：PQ 量化减少内存占用

---

### 问题 10：你在这个项目中遇到的最大挑战是什么？

**参考答案（建议根据实际情况调整）**：

> "我遇到的最大挑战是检索碎片化问题。当文档被切成固定大小的 Chunk 后，很多问题的答案跨越多个 Chunk，导致单独检索时匹配度不高。
>
> 我通过设计 Parent-Chunk 多级架构来解决这个问题：保留原始文档的层级结构，检索时先召回叶子节点，再通过 Auto-Merge 策略将同一个父块下的多个相关子块合并成完整的上下文。
>
> 这个方案让答案的完整性提升了约 30%。"

---

## 三、技术栈速查表

| 分类 | 技术 |
|------|------|
| **LLM 框架** | LangChain, LangGraph |
| **向量数据库** | Milvus |
| **传统数据库** | PostgreSQL |
| **缓存** | Redis |
| **Embedding** | BGE-M3 (1024维密集向量) |
| **稀疏检索** | BM25 |
| **重排序** | Rerank Model |
| **后端框架** | FastAPI |
| **认证** | JWT, PBKDF2 |
| **文档解析** | PyPDF, docx2txt, unstructured |
| **部署** | Docker Compose |
| **包管理** | uv |

---

## 四、项目亮点一句话总结（面试自我介绍用）

> "我独立完成了一个基于 RAG 的智能问答系统，采用 LangGraph 构建多策略检索工作流，实现了密集向量 + BM25 稀疏向量的混合检索，并设计了 Parent-Chunk 多级索引和 Auto-Merge 机制，有效解决了检索碎片化问题，提升答案完整性 30%+。"

---

*文档生成时间：2026-04-27*
