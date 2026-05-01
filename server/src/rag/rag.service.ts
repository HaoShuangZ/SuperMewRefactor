import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MilvusService } from '../milvus/milvus.service';
import { EmbeddingService } from '../embedding/embedding.service';
import { ParentChunkService } from './parent-chunk.service';

@Injectable()
export class RagService {
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly autoMergeEnabled: boolean;
  private readonly autoMergeThreshold: number;

  constructor(
    private configService: ConfigService,
    private milvusService: MilvusService,
    private embeddingService: EmbeddingService,
    private parentChunkService: ParentChunkService,
  ) {
    this.apiKey = this.configService.get('ARK_API_KEY', '');
    this.model = this.configService.get('MODEL', '');
    this.baseUrl = this.configService.get('BASE_URL', '');
    this.autoMergeEnabled = this.configService.get('AUTO_MERGE_ENABLED', 'true').toLowerCase() !== 'false';
    this.autoMergeThreshold = parseInt(this.configService.get('AUTO_MERGE_THRESHOLD', '2'), 10);
  }

  async chat(message: string, username: string, sessionId: string): Promise<any> {
    this.milvusService.ensureCollection();

    const retrievedDocs = await this.milvusService.hybridSearch(message, 5);

    const mergedDocs = this.autoMerge(retrievedDocs);

    const context = mergedDocs.map((doc: any, idx: number) =>
      `[${idx + 1}] ${doc.text}${doc.filename ? ` (来源: ${doc.filename})` : ''}`
    ).join('\n\n');

    const prompt = this.buildPrompt(message, context);

    const response = await this.callLLM(prompt);

    return {
      response,
      ragTrace: {
        toolUsed: true,
        toolName: 'search_knowledge_base',
        query: message,
        retrievedChunks: retrievedDocs,
        autoMergeEnabled: this.autoMergeEnabled,
        autoMergeApplied: mergedDocs.some((d: any) => d.mergedFromChildren),
      },
    };
  }

  async *chatStream(message: string, username: string, sessionId: string) {
    this.milvusService.ensureCollection();

    const retrievedDocs = await this.milvusService.hybridSearch(message, 5);
    const mergedDocs = this.autoMerge(retrievedDocs);

    const context = mergedDocs.map((doc: any, idx: number) =>
      `[${idx + 1}] ${doc.text}${doc.filename ? ` (来源: ${doc.filename})` : ''}`
    ).join('\n\n');

    const prompt = this.buildPrompt(message, context);

    yield `data: ${JSON.stringify({ type: 'chunk', content: '正在思考...' })}\n\n`;

    try {
      for await (const chunk of this.callLLMStream(prompt)) {
        yield `data: ${JSON.stringify({ type: 'chunk', content: chunk })}\n\n`;
      }
    } catch (error) {
      yield `data: ${JSON.stringify({ type: 'error', content: error.message })}\n\n`;
    }

    yield `data: ${JSON.stringify({ type: 'done', content: '' })}\n\n`;
  }

  private autoMerge(docs: any[]): any[] {
    if (!this.autoMergeEnabled || !docs.length) {
      return docs;
    }

    const groups = new Map<string, any[]>();
    for (const doc of docs) {
      const parentId = doc.parentChunkId || '';
      if (!parentId) continue;
      if (!groups.has(parentId)) {
        groups.set(parentId, []);
      }
      groups.get(parentId)!.push(doc);
    }

    const mergeParentIds = [...groups.entries()]
      .filter(([, children]) => children.length >= this.autoMergeThreshold)
      .map(([parentId]) => parentId);

    if (!mergeParentIds.length) {
      return docs;
    }

    const parentDocs = this.parentChunkService.getByChunkIds(mergeParentIds);
    const parentMap = new Map(parentDocs.map((p: any) => [p.chunkId, p]));

    const merged: any[] = [];
    for (const doc of docs) {
      const parentId = doc.parentChunkId || '';
      if (parentId && parentMap.has(parentId) && groups.get(parentId)!.length >= this.autoMergeThreshold) {
        const parent = parentMap.get(parentId)!;
        merged.push({
          ...parent,
          score: Math.max(parent.score || 0, doc.score || 0),
          mergedFromChildren: true,
          mergedChildCount: groups.get(parentId)!.length,
        });
      } else {
        merged.push(doc);
      }
    }

    return merged;
  }

  private buildPrompt(question: string, context: string): string {
    return `你是一个专业的智能问答助手。请根据以下参考文档回答用户的问题。

## 参考文档
${context || '（未找到相关文档）'}

## 用户问题
${question}

## 回答要求
1. 如果参考文档中有相关信息，请基于文档内容回答
2. 如果文档中没有相关信息，请说明"根据当前知识库未找到相关内容"
3. 回答要准确、简洁、有条理
4. 如果涉及文档来源，请注明

请开始回答：`;
  }

  private async callLLM(prompt: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM API error: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }

  private async *callLLMStream(prompt: string) {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`LLM API error: ${response.status}`);
    }

    const reader = response.body?.getReader();
    if (!reader) return;

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6);
          if (data === '[DONE]') return;
          try {
            const parsed = JSON.parse(data);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              yield content;
            }
          } catch {}
        }
      }
    }
  }
}
