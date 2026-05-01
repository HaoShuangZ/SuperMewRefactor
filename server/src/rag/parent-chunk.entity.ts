import { Entity, Column, PrimaryColumn, Index } from 'typeorm';

@Entity('parent_chunks')
export class ParentChunk {
  @PrimaryColumn({ length: 512 })
  chunkId: string;

  @Column({ type: 'text' })
  text: string;

  @Index()
  @Column({ length: 255 })
  filename: string;

  @Column({ length: 50, default: '' })
  fileType: string;

  @Column({ length: 1024, default: '' })
  filePath: string;

  @Column({ default: 0 })
  pageNumber: number;

  @Column({ length: 512, default: '' })
  parentChunkId: string;

  @Column({ length: 512, default: '' })
  rootChunkId: string;

  @Column({ default: 0 })
  chunkLevel: number;

  @Column({ default: 0 })
  chunkIdx: number;
}
