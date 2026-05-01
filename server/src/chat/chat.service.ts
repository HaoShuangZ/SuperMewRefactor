import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ChatSession } from './chat-session.entity';
import { ChatMessage } from './chat-message.entity';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatSession)
    private sessionRepository: Repository<ChatSession>,
    @InjectRepository(ChatMessage)
    private messageRepository: Repository<ChatMessage>,
  ) {}

  async getOrCreateSession(userId: number, sessionId: string): Promise<ChatSession> {
    let session = await this.sessionRepository.findOne({
      where: { userId, sessionId },
    });
    if (!session) {
      session = this.sessionRepository.create({
        userId,
        sessionId,
        metadata: {},
      });
      session = await this.sessionRepository.save(session);
    }
    return session;
  }

  async saveMessage(
    sessionId: number,
    messageType: string,
    content: string,
    ragTrace?: Record<string, any>,
  ): Promise<ChatMessage> {
    const message = this.messageRepository.create({
      sessionRefId: sessionId,
      messageType,
      content,
      ragTrace,
    });
    return this.messageRepository.save(message);
  }

  async getSessionMessages(userId: number, sessionId: string): Promise<any[]> {
    const session = await this.sessionRepository.findOne({
      where: { userId, sessionId },
    });
    if (!session) {
      return [];
    }
    const messages = await this.messageRepository.find({
      where: { sessionRefId: session.id },
      order: { timestamp: 'ASC' },
    });
    return messages.map((msg) => ({
      type: msg.messageType,
      content: msg.content,
      timestamp: msg.timestamp.toISOString(),
      ragTrace: msg.ragTrace,
    }));
  }

  async listSessions(userId: number): Promise<any[]> {
    const sessions = await this.sessionRepository.find({
      where: { userId },
      relations: ['messages'],
      order: { updatedAt: 'DESC' },
    });
    return sessions.map((s) => ({
      sessionId: s.sessionId,
      updatedAt: s.updatedAt.toISOString(),
      messageCount: s.messages?.length || 0,
    }));
  }

  async deleteSession(userId: number, sessionId: string): Promise<boolean> {
    const session = await this.sessionRepository.findOne({
      where: { userId, sessionId },
    });
    if (!session) {
      return false;
    }
    await this.sessionRepository.remove(session);
    return true;
  }
}
