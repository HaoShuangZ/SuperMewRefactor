import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class EmbeddingService implements OnModuleInit {
  private readonly logger = new Logger(EmbeddingService.name);
  private pipeline: any;
  private modelName: string;
  private denseDimension: number;
  private ready = false;

  constructor(private configService: ConfigService) {
    this.modelName = this.configService.get('EMBEDDING_MODEL_NAME', 'BAAI/bge-m3');
    this.denseDimension = parseInt(this.configService.get('DENSE_EMBEDDING_DIM', '1024'), 10);
  }

  async onModuleInit() {
    try {
      const { pipeline } = await import('@xenova/transformers');
      this.pipeline = await pipeline('feature-extraction', this.modelName, {
        quantized: false,
      });
      this.ready = true;
      this.logger.log(`Embedding model ${this.modelName} loaded`);
    } catch (error) {
      this.logger.warn(`Failed to load embedding model: ${error.message}. Using fallback.`);
      this.ready = false;
    }
  }

  async getDenseEmbedding(text: string): Promise<number[]> {
    if (!this.ready || !this.pipeline) {
      return this.fallbackDense(text);
    }
    const output = await this.pipeline(text, { pooling: 'cls', normalize: true });
    const vec = Array.from(output.data) as number[];
    return vec.slice(0, this.denseDimension);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    const results: number[][] = [];
    for (const text of texts) {
      results.push(await this.getDenseEmbedding(text));
    }
    return results;
  }

  getSparseVector(text: string): { indices: number[]; values: number[] } {
    const tokens = text.toLowerCase().replace(/[^\w\u4e00-\u9fff]/g, ' ').split(/\s+/).filter(t => t.length > 0);
    const freq = new Map<string, number>();
    for (const token of tokens) {
      freq.set(token, (freq.get(token) || 0) + 1);
    }
    const indices: number[] = [];
    const values: number[] = [];
    for (const [token, count] of freq.entries()) {
      const hash = this.hashToken(token);
      indices.push(hash);
      values.push(1 + Math.log(count));
    }
    return { indices, values };
  }

  private hashToken(token: string): number {
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      const char = token.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash) % 100000;
  }

  private fallbackDense(text: string): number[] {
    const vec = new Array(this.denseDimension).fill(0);
    const tokens = text.toLowerCase().split(/\s+/);
    for (let i = 0; i < tokens.length && i < this.denseDimension; i++) {
      let hash = 0;
      for (const ch of tokens[i]) {
        hash = ((hash << 5) - hash) + ch.charCodeAt(0);
        hash = hash & hash;
      }
      vec[i % this.denseDimension] += (Math.abs(hash) % 1000) / 1000;
    }
    const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
    return vec.map(v => v / norm);
  }
}
