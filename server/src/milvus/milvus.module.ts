import { Module, forwardRef } from '@nestjs/common';
import { MilvusService } from './milvus.service';
import { EmbeddingModule } from '../embedding/embedding.module';

@Module({
  imports: [forwardRef(() => EmbeddingModule)],
  providers: [MilvusService],
  exports: [MilvusService],
})
export class MilvusModule {}
