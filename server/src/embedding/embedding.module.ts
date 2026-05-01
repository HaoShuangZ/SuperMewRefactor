import { Module, forwardRef } from '@nestjs/common';
import { EmbeddingService } from './embedding.service';
import { MilvusModule } from '../milvus/milvus.module';

@Module({
  imports: [forwardRef(() => MilvusModule)],
  providers: [EmbeddingService],
  exports: [EmbeddingService],
})
export class EmbeddingModule {}
