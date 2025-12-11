/**
 * Spam Detector Implementation
 * Handles message frequency analysis and entropy calculation for spam detection
 */

import type { SpamDetector, EntropyCalculation, MessageBuffer } from './interfaces.js';

export class SpamDetectorImpl implements SpamDetector {
  private messageBuffers: Map<string, MessageBuffer>;
  private spamThreshold: number; // Messages per minute
  private entropyWindow: number; // Time window in minutes
  private cleanupInterval: NodeJS.Timeout | null;

  constructor(spamThreshold: number = 10, entropyWindow: number = 5) {
    this.messageBuffers = new Map();
    this.spamThreshold = spamThreshold;
    this.entropyWindow = entropyWindow;
    this.cleanupInterval = null;
    
    // Start cleanup process
    this.startCleanup();
  }

  /**
   * Add message to spam detection buffer
   */
  addMessage(channelId: string, timestamp: Date): void {
    if (!this.messageBuffers.has(channelId)) {
      this.messageBuffers.set(channelId, {
        channelId,
        messages: []
      });
    }

    const buffer = this.messageBuffers.get(channelId)!;
    buffer.messages.push({
      timestamp,
      messageId: `${channelId}-${timestamp.getTime()}-${Math.random()}`
    });

    // Keep only messages within the entropy window
    this.cleanupChannelBuffer(channelId);
  }

  /**
   * Calculate entropy for spam detection
   */
  calculateEntropy(channelId: string): EntropyCalculation {
    const buffer = this.messageBuffers.get(channelId);
    
    if (!buffer || buffer.messages.length === 0) {
      return {
        messageCount: 0,
        timeWindow: this.entropyWindow,
        messagesPerMinute: 0,
        isSpam: false
      };
    }

    const now = new Date();
    const windowStart = new Date(now.getTime() - (this.entropyWindow * 60 * 1000));
    
    // Count messages within the time window
    const recentMessages = buffer.messages.filter(msg => msg.timestamp >= windowStart);
    const messageCount = recentMessages.length;
    const messagesPerMinute = messageCount / this.entropyWindow;
    
    return {
      messageCount,
      timeWindow: this.entropyWindow,
      messagesPerMinute,
      isSpam: messagesPerMinute > this.spamThreshold
    };
  }

  /**
   * Check if channel is experiencing spam
   */
  isSpam(channelId: string): boolean {
    const entropy = this.calculateEntropy(channelId);
    return entropy.isSpam;
  }

  /**
   * Clean up old messages from buffer for a specific channel
   */
  private cleanupChannelBuffer(channelId: string): void {
    const buffer = this.messageBuffers.get(channelId);
    if (!buffer) return;

    const now = new Date();
    const windowStart = new Date(now.getTime() - (this.entropyWindow * 60 * 1000));
    
    // Keep only messages within the entropy window
    buffer.messages = buffer.messages.filter(msg => msg.timestamp >= windowStart);
    
    // Remove empty buffers
    if (buffer.messages.length === 0) {
      this.messageBuffers.delete(channelId);
    }
  }

  /**
   * Clear old messages from all buffers
   */
  cleanup(): void {
    const channelIds = Array.from(this.messageBuffers.keys());
    
    for (const channelId of channelIds) {
      this.cleanupChannelBuffer(channelId);
    }
  }

  /**
   * Start automatic cleanup process
   */
  private startCleanup(): void {
    // Run cleanup every minute
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 60 * 1000);
  }

  /**
   * Stop automatic cleanup process
   */
  stopCleanup(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }

  /**
   * Update spam detection configuration
   */
  updateConfig(spamThreshold: number, entropyWindow: number): void {
    this.spamThreshold = spamThreshold;
    this.entropyWindow = entropyWindow;
    
    // Clean up all buffers with new window size
    this.cleanup();
  }

  /**
   * Get current spam detection statistics
   */
  getStats(): {
    totalChannels: number;
    totalMessages: number;
    spamChannels: number;
    averageMessagesPerMinute: number;
  } {
    let totalMessages = 0;
    let spamChannels = 0;
    let totalMessagesPerMinute = 0;

    for (const [channelId, buffer] of this.messageBuffers) {
      totalMessages += buffer.messages.length;
      
      const entropy = this.calculateEntropy(channelId);
      totalMessagesPerMinute += entropy.messagesPerMinute;
      
      if (entropy.isSpam) {
        spamChannels++;
      }
    }

    return {
      totalChannels: this.messageBuffers.size,
      totalMessages,
      spamChannels,
      averageMessagesPerMinute: this.messageBuffers.size > 0 
        ? totalMessagesPerMinute / this.messageBuffers.size 
        : 0
    };
  }

  /**
   * Get buffer information for a specific channel
   */
  getChannelBuffer(channelId: string): MessageBuffer | null {
    return this.messageBuffers.get(channelId) || null;
  }

  /**
   * Clear all message buffers
   */
  clearAllBuffers(): void {
    this.messageBuffers.clear();
  }

  /**
   * Get current configuration
   */
  getConfig(): { spamThreshold: number; entropyWindow: number } {
    return {
      spamThreshold: this.spamThreshold,
      entropyWindow: this.entropyWindow
    };
  }
}