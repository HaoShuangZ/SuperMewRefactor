import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { DocumentService } from './document.service';
import { DocumentController } from './document.controller';
import { MilvusModule } from '../milvus/milvus.module';
import { EmbeddingModule } from '../embedding/embedding.module';
import { RagModule } from '../rag/rag-parent-chunk.module';

@Module({
  imports: [
    MulterModule.register({
      dest: './data/documents',
    }),
    MilvusModule,
    EmbeddingModule,
    RagModule,
  ],
  providers: [DocumentService],
  controllers: [DocumentController],
  exports: [DocumentService],
})
export class DocumentModule {}
