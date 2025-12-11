/**
 * Database interfaces and types for Julia Discord Bot
 * Defines the core data structures for user profiles, memories, and channel states
 */

export type RelationshipStatus = 'Stranger' | 'Friend' | 'Bestie' | 'Crush' | 'Boyfriend';

export interface UserProfile {
  userId: string;
  closenessLevel: number; // 1-10
  romanceScore: number; // 0-100
  relationshipStatus: RelationshipStatus;
  vibeCheck: string;
  sarcasticTolerance: number; // 0.0-1.0
  interactionCount: number;
  lastInteraction: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Memory {
  id: string;
  userId: string;
  content: string;
  keywords: string[];
  embedding: number[];
  metadata: MemoryMetadata;
  createdAt: Date;
}

export interface MemoryMetadata {
  originalLanguage?: 'english' | 'arabic' | 'franco';
  extractedFacts?: string[];
  emotionalContext?: string;
  conversationContext?: string;
}

export interface ChannelState {
  channelId: string;
  lastMessageTime: Date;
  messageBuffer: MessageBuffer[];
  silenceDuration: number; // in minutes
}

export interface MessageBuffer {
  userId: string;
  content: string;
  timestamp: Date;
  isMention: boolean;
}

export interface ProfileUpdate {
  closenessLevel?: number;
  romanceScore?: number;
  relationshipStatus?: RelationshipStatus;
  vibeCheck?: string;
  sarcasticTolerance?: number;
  interactionCount?: number;
  lastInteraction?: Date;
  updatedAt?: Date;
}

export interface InteractionAnalysis {
  romanceIndicator: number;
  vibeCheck: string;
  suggestedAction: 'None' | 'Roast' | 'Flirt' | 'DM_Slide';
  memoryFacts: string[];
}

// Database operation result types
export interface DatabaseResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  count: number;
  hasMore: boolean;
}