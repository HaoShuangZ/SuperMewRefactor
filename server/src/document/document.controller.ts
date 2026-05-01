import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  HttpException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DocumentService } from './document.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SetMetadata } from '@nestjs/common';

export const Roles = (...roles: string[]) => SetMetadata('roles', roles);

@Controller('documents')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DocumentController {
  constructor(private documentService: DocumentService) {}

  @Get()
  @Roles('admin')
  async listDocuments() {
    try {
      const documents = await this.documentService.listDocuments();
      return { documents };
    } catch (error) {
      throw new HttpException('获取文档列表失败', 500);
    }
  }

  @Post('upload')
  @Roles('admin')
  @UseInterceptors(FileInterceptor('file'))
  async uploadDocument(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new HttpException('请选择要上传的文件', 400);
    }
    try {
      const result = await this.documentService.uploadDocument(file);
      return {
        filename: result.filename,
        chunksProcessed: result.chunksProcessed,
        message: `成功上传并处理 ${file.originalname}，共 ${result.chunksProcessed} 个分块`,
      };
    } catch (error) {
      throw new HttpException(error.message || '文档上传失败', 500);
    }
  }

  @Delete(':filename')
  @Roles('admin')
  async deleteDocument(@Param('filename') filename: string) {
    try {
      const result = await this.documentService.deleteDocument(filename);
      return {
        filename,
        chunksDeleted: result.chunksDeleted,
        message: `成功删除文档 ${filename}，共 ${result.chunksDeleted} 个向量`,
      };
    } catch (error) {
      throw new HttpException('删除文档失败', 500);
    }
  }
}
