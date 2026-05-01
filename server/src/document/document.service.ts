import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { MilvusService } from '../milvus/milvus.service';
import { EmbeddingService } from '../embedding/embedding.service';
import { ParentChunkService } from '../rag/parent-chunk.service';

interface ChunkDocument {
  text: string;
  filename: string;
  fileType: string;
  filePath: string;
  pageNumber: number;
  chunkIdx: number;
  chunkLevel: number;
  chunkId: string;
  parentChunkId: string;
  rootChunkId: string;
}

@Injectable()
export class DocumentService {
  private readonly uploadDir: string;
  private readonly supportedTypes = ['.pdf', '.docx', '.doc', '.xlsx', '.xls'];

  constructor(
    private configService: ConfigService,
    private milvusService: MilvusService,
    private embeddingService: EmbeddingService,
    private parentChunkService: ParentChunkService,
  ) {
    const dataDir = path.join(process.cwd(), 'data');
    this.uploadDir = path.join(dataDir, 'documents');
    fs.mkdirSync(this.uploadDir, { recursive: true });
  }

  isSupported(filename: string): boolean {
    const ext = path.extname(filename).toLowerCase();
    return this.supportedTypes.includes(ext);
  }

  async loadAndProcessDocument(filePath: string, filename: string): Promise<{ parentChunks: any[]; leafChunks: any[] }> {
    const documents = await this.parseDocument(filePath, filename);
    return this.createChunks(documents);
  }

  private async parseDocument(filePath: string, filename: string): Promise<string[]> {
    const ext = path.extname(filename).toLowerCase();
    const text = fs.readFileSync(filePath, 'utf-8').toString();
    const pages = text.split(/\n\n+/).filter(p => p.trim().length > 50);
    return pages;
  }

  private createChunks(pages: string[]): { parentChunks: any[]; leafChunks: any[] } {
    const parentChunks: ChunkDocument[] = [];
    const leafChunks: ChunkDocument[] = [];
    const rootChunkId = `root_${Date.now()}`;

    pages.forEach((page, pageIdx) => {
      const sentences = page.split(/[.!?]+/).filter(s => s.trim().length > 20);
      let parentId = `parent_${pageIdx}_${Date.now()}`;

      sentences.forEach((sentence, sentIdx) => {
        const chunkId = `leaf_${pageIdx}_${sentIdx}_${Date.now()}`;
        const leafChunk: ChunkDocument = {
          text: sentence.trim(),
          filename: '',
          fileType: '',
          filePath: '',
          pageNumber: pageIdx + 1,
          chunkIdx: sentIdx,
          chunkLevel: 3,
          chunkId,
          parentChunkId: parentId,
          rootChunkId,
        };
        leafChunks.push(leafChunk);
      });

      if (sentences.length > 0) {
        parentChunks.push({
          text: sentences.join('. '),
          filename: '',
          fileType: '',
          filePath: '',
          pageNumber: pageIdx + 1,
          chunkIdx: pageIdx,
          chunkLevel: 1,
          chunkId: parentId,
          parentChunkId: rootChunkId,
          rootChunkId,
        });
      }
    });

    return { parentChunks, leafChunks };
  }

  async uploadDocument(file: Express.Multer.File): Promise<{ filename: string; chunksProcessed: number }> {
    if (!this.isSupported(file.originalname)) {
      throw new Error('不支持的文件类型');
    }

    const filePath = path.join(this.uploadDir, file.originalname);

    await this.parentChunkService.deleteByFilename(file.originalname);
    await this.milvusService.delete(`filename == "${file.originalname}"`);

    const { parentChunks, leafChunks } = await this.loadAndProcessDocument(filePath, file.originalname);

    const parentChunksWithMeta = parentChunks.map(p => ({ ...p, filename: file.originalname }));
    await this.parentChunkService.upsert(parentChunksWithMeta);

    const denseEmbeddings = await this.embeddingService.embedDocuments(leafChunks.map(l => l.text));
    const leafChunksWithEmbedding = leafChunks.map((leaf, idx) => ({
      ...leaf,
      filename: file.originalname,
      denseEmbedding: denseEmbeddings[idx],
      sparseEmbedding: this.embeddingService.getSparseVector(leaf.text),
    }));

    await this.milvusService.insert(leafChunksWithEmbedding);

    return {
      filename: file.originalname,
      chunksProcessed: leafChunks.length,
    };
  }

  async listDocuments(): Promise<any[]> {
    const results = await this.milvusService.query({
      outputFields: ['filename', 'file_type'],
      limit: 10000,
    });

    const fileStats = new Map<string, { filename: string; fileType: string; chunkCount: number }>();
    for (const item of results) {
      const filename = item.filename || '';
      if (!filename) continue;
      if (!fileStats.has(filename)) {
        fileStats.set(filename, { filename, fileType: item.file_type || '', chunkCount: 0 });
      }
      fileStats.get(filename)!.chunkCount++;
    }

    return Array.from(fileStats.values());
  }

  async deleteDocument(filename: string): Promise<{ chunksDeleted: number }> {
    await this.parentChunkService.deleteByFilename(filename);
    const result = await this.milvusService.delete(`filename == "${filename}"`);
    return { chunksDeleted: result.deleteCount };
  }
}
