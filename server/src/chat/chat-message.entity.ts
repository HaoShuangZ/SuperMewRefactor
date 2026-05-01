import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ChatSession } from './chat-session.entity';

@Entity('chat_messages')
export class ChatMessage {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => ChatSession, (session) => session.messages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_ref_id' })
  session: ChatSession;

  @Column({ name: 'session_ref_id' })
  sessionRefId: number;

  @Column({ name: 'message_type', length: 20 })
  messageType: string;

  @Column({ type: 'text' })
  content: string;

  @CreateDateColumn({ name: 'timestamp' })
  timestamp: Date;

  @Column({ name: 'rag_trace', type: 'jsonb', nullable: true })
  ragTrace: Record<string, any>;
}
