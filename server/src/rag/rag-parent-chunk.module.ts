import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ParentChunk } from './parent-chunk.entity';
import { ParentChunkService } from './parent-chunk.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ParentChunk]),
  ],
  providers: [ParentChunkService],
  exports: [ParentChunkService],
})
export class RagParentChunkModule {}
