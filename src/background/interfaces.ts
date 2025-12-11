/**
 * Background Processing System Interfaces
 * Defines the core interfaces for job scheduling, impression analysis, and boredom monitoring
 */

import { UserProfile, InteractionAnalysis, ChannelState } from '../database/interfaces.js';

export interface BackgroundJob {
  id: string;
  type: JobType;
  data: any;
  priority: number;
  createdAt: Date;
  scheduledAt?: Date;
  attempts: number;
  maxAttempts: number;
  error?: string;
}

export type JobType = 'impression_analysis' | 'boredom_check' | 'proactive_message';

export interface JobQueue {
  /**
   * Add a job to the queue
   */
  addJob(type: JobType, data: any, options?: JobOptions): Promise<BackgroundJob>;
  
  /**
   * Process the next job in the queue
   */
  processNext(): Promise<boolean>;
  
  /**
   * Start the job processor
   */
  start(): void;
  
  /**
   * Stop the job processor
   */
  stop(): void;
  
  /**
   * Get queue statistics
   */
  getStats(): Promise<QueueStats>;
}

export interface JobOptions {
  priority?: number;
  delay?: number; // Delay in milliseconds
  maxAttempts?: number;
}

export interface QueueStats {
  pending: number;
  processing: number;
  completed: number;
  failed: number;
}

export interface ImpressionAnalysisData {
  userId: string;
  messages: MessageForAnalysis[];
  currentProfile: UserProfile;
}

export interface MessageForAnalysis {
  content: string;
  timestamp: Date;
  isMention: boolean;
  channelId: string;
}

export interface BoredomCheckData {
  channelId: string;
  lastMessageTime: Date;
  silenceThresholdMinutes: number;
}

export interface ProactiveMessageData {
  channelId: string;
  messageType: 'general' | 'targeted';
  targetUserId?: string;
  reason: 'boredom' | 'revival';
}

export interface ImpressionAnalyzer {
  /**
   * Analyze user interactions and generate profile updates
   */
  analyzeInteractions(data: ImpressionAnalysisData): Promise<InteractionAnalysis>;
  
  /**
   * Determine if analysis should be triggered based on message count
   */
  shouldTriggerAnalysis(userId: string, messageCount: number): boolean;
}

export interface BoredomMonitor {
  /**
   * Check if a channel should be considered bored/inactive
   */
  checkChannelBoredom(channelId: string): Promise<boolean>;
  
  /**
   * Generate appropriate revival message based on context
   */
  generateRevivalMessage(data: ProactiveMessageData): Promise<string>;
  
  /**
   * Determine if proactive messaging should be triggered
   */
  shouldTriggerProactiveMessage(channelState: ChannelState): boolean;
}

export interface BackgroundProcessor {
  /**
   * Start all background processing systems
   */
  start(): Promise<void>;
  
  /**
   * Stop all background processing systems
   */
  stop(): Promise<void>;
  
  /**
   * Schedule impression analysis for a user
   */
  scheduleImpressionAnalysis(userId: string, messages: MessageForAnalysis[]): Promise<void>;
  
  /**
   * Schedule boredom check for a channel
   */
  scheduleBoredomCheck(channelId: string): Promise<void>;
  
  /**
   * Get processing statistics
   */
  getStats(): Promise<ProcessorStats>;
}

export interface ProcessorStats {
  jobQueue: QueueStats;
  impressionAnalysisCount: number;
  boredomChecksCount: number;
  proactiveMessagesCount: number;
  uptime: number;
}

export interface JobResult {
  success: boolean;
  data?: any;
  error?: string;
  shouldRetry?: boolean;
}