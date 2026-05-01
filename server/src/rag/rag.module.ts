import { Module } from '@nestjs/common';
import { RagService } from './rag.service';
import { RagParentChunkModule } from './rag-parent-chunk.module';
import { MilvusModule } from '../milvus/milvus.module';
import { EmbeddingModule } from '../embedding/embedding.module';

@Module({
  imports: [RagParentChunkModule, MilvusModule, EmbeddingModule],
  providers: [RagService],
  exports: [RagService],
})
export class RagModule {}
