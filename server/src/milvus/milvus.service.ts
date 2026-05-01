import { Injectable, OnModuleInit, OnModuleDestroy, Inject, forwardRef, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  MilvusClient,
  DataType,
  MetricType,
} from '@zilliz/milvus2-sdk-node';
import { EmbeddingService } from '../embedding/embedding.service';

@Injectable()
export class MilvusService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MilvusService.name);
  private client: MilvusClient;
  private collectionName: string;
  private denseDimension: number;
  private initialized = false;

  constructor(
    private configService: ConfigService,
    @Inject(forwardRef(() => EmbeddingService))
    private embeddingService: EmbeddingService,
  ) {
    const host = this.configService.get('MILVUS_HOST', '127.0.0.1');
    const port = this.configService.get('MILVUS_PORT', '19530');
    this.collectionName = this.configService.get('MILVUS_COLLECTION', 'embeddings_collection');
    this.denseDimension = parseInt(this.configService.get('DENSE_EMBEDDING_DIM', '1024'), 10);
    this.client = new MilvusClient({ address: `${host}:${port}` });
  }

  async onModuleInit() {
    this.logger.log('MilvusService initialized');
  }

  async onModuleDestroy() {
    await this.client.closeConnection();
  }

  async ensureCollection(): Promise<void> {
    if (this.initialized) return;

    const has = await this.client.hasCollection({
      collection_name: this.collectionName,
    });

    if (!has.value) {
      const schema = [
        { name: 'text', data_type: DataType.VarChar, max_length: 65535 },
        { name: 'filename', data_type: DataType.VarChar, max_length: 255 },
        { name: 'file_type', data_type: DataType.VarChar, max_length: 50 },
        { name: 'page_number', data_type: DataType.Int64 },
        { name: 'chunk_id', data_type: DataType.VarChar, max_length: 512 },
        { name: 'parent_chunk_id', data_type: DataType.VarChar, max_length: 512 },
        { name: 'dense_embedding', data_type: DataType.FloatVector, dim: this.denseDimension },
        { name: 'sparse_embedding', data_type: DataType.SparseFloatVector },
      ];

      await this.client.createCollection({
        collection_name: this.collectionName,
        fields: schema,
      });

      await this.client.createIndex({
        collection_name: this.collectionName,
        field_name: 'dense_embedding',
        index_type: 'HNSW',
        metric_type: MetricType.L2,
        params: { M: 16, efConstruction: 256 },
      });

      await this.client.createIndex({
        collection_name: this.collectionName,
        field_name: 'sparse_embedding',
        index_type: 'SPARSE_INVERTED_INDEX',
        metric_type: MetricType.IP,
        params: { drop_ratio: 0.2 },
      });

      this.logger.log(`Collection ${this.collectionName} created`);
    }

    await this.client.loadCollection({ collection_name: this.collectionName });
    this.initialized = true;
  }

  async insert(data: any[]): Promise<void> {
    await this.ensureCollection();
    await this.client.insert({
      collection_name: this.collectionName,
      data,
    });
  }

  async hybridSearch(query: string, topK: number): Promise<any[]> {
    await this.ensureCollection();

    const denseVector = await this.embeddingService.getDenseEmbedding(query);
    const sparseVector = this.embeddingService.getSparseVector(query);

    const sparseFormatted: Record<number, number> = {};
    if (sparseVector.indices && sparseVector.values) {
      for (let i = 0; i < sparseVector.indices.length; i++) {
        sparseFormatted[sparseVector.indices[i]] = sparseVector.values[i];
      }
    }

    const results = await this.client.hybridSearch({
      collection_name: this.collectionName,
      reqs: [
        {
          vectors: [denseVector],
          anns_field: 'dense_embedding',
          topk: topK * 2,
          metric_type: MetricType.L2,
          params: { nprobe: 16 },
        },
        {
          vectors: [sparseFormatted],
          anns_field: 'sparse_embedding',
          topk: topK * 2,
          metric_type: MetricType.IP,
          params: { drop_ratio: 0.2 },
        },
      ],
      rerank: {
        strategy: 'rrf',
        params: { k: 60 },
      },
      limit: topK,
      output_fields: ['text', 'filename', 'page_number', 'chunk_id', 'parent_chunk_id'],
    });

    return (results.results || []).map((hit: any) => ({
      text: hit.text || '',
      filename: hit.filename || '',
      pageNumber: hit.page_number || 0,
      chunkId: hit.chunk_id || '',
      parentChunkId: hit.parent_chunk_id || '',
      score: hit.score || 0,
    }));
  }

  async delete(filterExpr: string): Promise<{ deleteCount: number }> {
    await this.ensureCollection();
    const result = await this.client.delete({
      collection_name: this.collectionName,
      filter: filterExpr,
    });
    return { deleteCount: result.delete_count || 0 };
  }

  async query(options: any): Promise<any[]> {
    await this.ensureCollection();
    const result = await this.client.query({
      collection_name: this.collectionName,
      ...options,
    });
    return result.data || [];
  }
}
