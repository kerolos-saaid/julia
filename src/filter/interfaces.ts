/**
 * Smart Filter Engine Interfaces
 * Provides abstraction for local message filtering and probability-based response decisions
 */

export interface SmartFilterConfig {
  keywordProbability: number; // 30% for keyword messages
  baselineProbability: number; // 1% for non-keyword messages
  spamThreshold: number; // Messages per minute threshold for spam detection
  entropyWindow: number; // Time window in minutes for entropy calculation
  triggerKeywords: string[]; // Configurable trigger words
  randomSeed?: number; // Optional seed for testing reproducibility
}

export interface MessageAnalysis {
  hasKeywords: boolean;
  detectedKeywords: string[];
  hasNameMention: boolean;
  detectedNameVariations: string[];
  isSpam: boolean;
  entropy: number;
  shouldRespond: boolean;
  probability: number;
  timestamp: Date;
  // New context analysis fields
  isReplyToJulia?: boolean;
  conversationContext?: ConversationContext;
  replyAnalysis?: ReplyAnalysis;
}

export interface ConversationContext {
  lastJuliaMessageTime?: Date;
  lastJuliaMessageId?: string;
  timeSinceLastJuliaMessage?: number; // in seconds
  isInActiveConversation: boolean;
  conversationParticipants: string[];
  messagesSinceJuliaResponse: number;
}

export interface ReplyAnalysis {
  isDirectReply: boolean; // Reply to Julia's message specifically
  isContextualReply: boolean; // Related to Julia's message content
  isAddressingJulia: boolean; // Addressing Julia by name or context
  replyIndicators: string[]; // Words/phrases that indicate it's a reply
  confidenceScore: number; // 0-1 confidence that it's meant for Julia
  reasoning: string; // Why we think it's a reply or not
}

export interface EntropyCalculation {
  messageCount: number;
  timeWindow: number; // in minutes
  messagesPerMinute: number;
  isSpam: boolean;
}

export interface ProbabilityGate {
  /**
   * Determine if a message should trigger a response based on probability
   */
  shouldRespond(hasKeywords: boolean, randomValue?: number): boolean;
  
  /**
   * Get the probability for a given message type
   */
  getProbability(hasKeywords: boolean): number;
  
  /**
   * Generate a random value for testing purposes
   */
  generateRandomValue(): number;
}

export interface KeywordDetector {
  /**
   * Check if message contains trigger keywords
   */
  detectKeywords(message: string): string[];
  
  /**
   * Check if message has any keywords
   */
  hasKeywords(message: string): boolean;
  
  /**
   * Add new trigger keywords
   */
  addKeywords(keywords: string[]): void;
  
  /**
   * Get current keyword list
   */
  getKeywords(): string[];
}

export interface SpamDetector {
  /**
   * Add message to spam detection buffer
   */
  addMessage(channelId: string, timestamp: Date): void;
  
  /**
   * Calculate entropy for spam detection
   */
  calculateEntropy(channelId: string): EntropyCalculation;
  
  /**
   * Check if channel is experiencing spam
   */
  isSpam(channelId: string): boolean;
  
  /**
   * Clear old messages from buffer
   */
  cleanup(): void;
}

export interface ISmartFilter {
  /**
   * Analyze message and determine if response should be generated
   */
  analyzeMessage(message: string, channelId: string, isMentioned: boolean, messageContext?: MessageContext): Promise<MessageAnalysis>;
  
  /**
   * Extract keywords from message
   */
  extractKeywords(message: string): string[];
  
  /**
   * Calculate entropy for spam detection
   */
  calculateEntropy(channelId: string): EntropyCalculation;
  
  /**
   * Check if message should trigger response (main entry point)
   */
  shouldRespond(message: string, channelId: string, isMentioned: boolean, messageContext?: MessageContext): Promise<boolean>;
  
  /**
   * Update filter configuration
   */
  updateConfig(config: Partial<SmartFilterConfig>): void;
  
  /**
   * Get current filter statistics
   */
  getStats(): FilterStats;
  
  /**
   * Add trigger keywords to the filter
   */
  addTriggerKeywords(keywords: string[]): void;
  
  /**
   * Remove trigger keywords from the filter
   */
  removeTriggerKeywords(keywords: string[]): void;
  
  /**
   * Track Julia's message for context analysis
   */
  trackJuliaMessage(channelId: string, messageId: string, content: string): void;
  
  /**
   * Analyze if a message is a reply to Julia
   */
  analyzeReplyToJulia(message: string, channelId: string, authorId: string): Promise<ReplyAnalysis>;
}

export interface MessageContext {
  messageId: string;
  authorId: string;
  authorUsername: string;
  replyToMessageId?: string;
  replyToAuthorId?: string;
  channelHistory?: ChannelMessage[];
}

export interface ChannelMessage {
  messageId: string;
  authorId: string;
  authorUsername: string;
  content: string;
  timestamp: Date;
  isFromJulia: boolean;
}

export interface FilterStats {
  totalMessages: number;
  keywordMessages: number;
  baselineMessages: number;
  spamMessages: number;
  responsesTriggered: number;
  apiCallsSaved: number;
  keywordHitRate: number;
  baselineHitRate: number;
}

export interface MessageBuffer {
  channelId: string;
  messages: Array<{
    timestamp: Date;
    messageId: string;
  }>;
}