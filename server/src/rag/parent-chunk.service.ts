import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ParentChunk } from './parent-chunk.entity';

@Injectable()
export class ParentChunkService implements OnModuleInit {
  constructor(
    @InjectRepository(ParentChunk)
    private parentChunkRepository: Repository<ParentChunk>,
  ) {}

  onModuleInit() {}

  async upsert(documents: any[]): Promise<void> {
    if (!documents.length) return;

    for (const doc of documents) {
      const existing = await this.parentChunkRepository.findOne({
        where: { chunkId: doc.chunkId },
      });

      if (existing) {
        existing.text = doc.text;
        existing.filename = doc.filename;
        existing.fileType = doc.fileType;
        existing.pageNumber = doc.pageNumber || 0;
        existing.parentChunkId = doc.parentChunkId || '';
        existing.rootChunkId = doc.rootChunkId || '';
        existing.chunkLevel = doc.chunkLevel || 0;
        await this.parentChunkRepository.save(existing);
      } else {
        const entity = this.parentChunkRepository.create({
          chunkId: doc.chunkId,
          text: doc.text,
          filename: doc.filename,
          fileType: doc.fileType || '',
          filePath: doc.filePath || '',
          pageNumber: doc.pageNumber || 0,
          parentChunkId: doc.parentChunkId || '',
          rootChunkId: doc.rootChunkId || '',
          chunkLevel: doc.chunkLevel || 0,
          chunkIdx: doc.chunkIdx || 0,
        });
        await this.parentChunkRepository.save(entity);
      }
    }
  }

  async deleteByFilename(filename: string): Promise<void> {
    await this.parentChunkRepository.delete({ filename });
  }

  getByChunkIds(chunkIds: string[]): any[] {
    return [];
  }
}
