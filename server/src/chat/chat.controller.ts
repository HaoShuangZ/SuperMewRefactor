import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  HttpException,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RagService } from '../rag/rag.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(
    private chatService: ChatService,
    private ragService: RagService,
  ) {}

  @Get('sessions/:sessionId')
  async getSessionMessages(@Param('sessionId') sessionId: string, @Request() req) {
    try {
      const messages = await this.chatService.getSessionMessages(req.user.sub, sessionId);
      return { messages };
    } catch (error) {
      throw new HttpException('获取会话消息失败', 500);
    }
  }

  @Get('sessions')
  async listSessions(@Request() req) {
    try {
      const sessions = await this.chatService.listSessions(req.user.sub);
      return { sessions };
    } catch (error) {
      throw new HttpException('获取会话列表失败', 500);
    }
  }

  @Delete('sessions/:sessionId')
  async deleteSession(@Param('sessionId') sessionId: string, @Request() req) {
    try {
      const deleted = await this.chatService.deleteSession(req.user.sub, sessionId);
      if (!deleted) {
        throw new HttpException('会话不存在', 404);
      }
      return { sessionId, message: '成功删除会话' };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new HttpException('删除会话失败', 500);
    }
  }

  @Post('chat')
  async chat(@Body() body: { message: string; sessionId?: string }, @Request() req) {
    try {
      const sessionId = body.sessionId || 'default_session';
      const session = await this.chatService.getOrCreateSession(req.user.sub, sessionId);

      const aiMessage = await this.chatService.saveMessage(
        session.id,
        'human',
        body.message,
      );

      const response = await this.ragService.chat(body.message, req.user.username, sessionId);

      await this.chatService.saveMessage(
        session.id,
        'ai',
        response.response,
        response.ragTrace,
      );

      return response;
    } catch (error) {
      const message = error.message || '';
      if (message.includes('429')) {
        throw new HttpException('上游模型服务限流，请稍后重试', 429);
      }
      throw new HttpException(message || '聊天失败', 500);
    }
  }

  @Post('chat/stream')
  async chatStream(@Body() body: { message: string; sessionId?: string }, @Request() req) {
    return this.ragService.chatStream(body.message, req.user.username, body.sessionId || 'default_session');
  }
}
