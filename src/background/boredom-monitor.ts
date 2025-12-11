/**
 * Boredom Monitor - Detects channel inactivity and triggers proactive messaging
 * Implements the 12-hour silence detection and revival message system
 */

import { 
  BoredomMonitor, 
  BoredomCheckData, 
  ProactiveMessageData 
} from './interfaces.js';
import { ChannelState, RelationshipStatus } from '../database/interfaces.js';
import { ChannelStateManager } from '../database/channel-state-manager.js';
import { UserProfileManager } from '../database/user-profile-manager.js';
import { AIProcessor } from '../ai/processor.js';

export class ChannelBoredomMonitor implements BoredomMonitor {
  private channelStateManager: ChannelStateManager;
  private userProfileManager: UserProfileManager;
  private aiProcessor: AIProcessor;
  private readonly BOREDOM_THRESHOLD_MINUTES = 720; // 12 hours
  private boredomTimers: Map<string, NodeJS.Timeout> = new Map();
  private lastBoredomCheck: Map<string, Date> = new Map();

  constructor(
    channelStateManager: ChannelStateManager,
    userProfileManager: UserProfileManager,
    aiProcessor: AIProcessor
  ) {
    this.channelStateManager = channelStateManager;
    this.userProfileManager = userProfileManager;
    this.aiProcessor = aiProcessor;
  }

  /**
   * Check if a channel should be considered bored/inactive
   */
  async checkChannelBoredom(channelId: string): Promise<boolean> {
    try {
      console.log(`😴 Checking boredom for channel ${channelId}`);

      const channelStateResult = await this.channelStateManager.getChannelState(channelId);
      if (!channelStateResult.success || !channelStateResult.data) {
        console.log(`⚠️ Could not get channel state for ${channelId}`);
        return false;
      }

      const channelState = channelStateResult.data;
      const now = new Date();
      const silenceMinutes = Math.floor((now.getTime() - channelState.lastMessageTime.getTime()) / (1000 * 60));

      console.log(`📊 Channel ${channelId} has been silent for ${silenceMinutes} minutes (threshold: ${this.BOREDOM_THRESHOLD_MINUTES})`);

      // Check if we've already triggered boredom for this silence period
      const lastCheck = this.lastBoredomCheck.get(channelId);
      if (lastCheck && lastCheck > channelState.lastMessageTime) {
        console.log(`⏭️ Already triggered boredom for this silence period in channel ${channelId}`);
        return false;
      }

      const isBored = silenceMinutes >= this.BOREDOM_THRESHOLD_MINUTES;
      
      if (isBored) {
        // Mark that we've checked this silence period
        this.lastBoredomCheck.set(channelId, now);
        console.log(`😴 Channel ${channelId} is bored! Triggering proactive messaging`);
      }

      return isBored;
    } catch (error) {
      console.error(`❌ Error checking boredom for channel ${channelId}:`, error);
      return false;
    }
  }

  /**
   * Generate appropriate revival message based on context
   */
  async generateRevivalMessage(data: ProactiveMessageData): Promise<string> {
    try {
      console.log(`💬 Generating ${data.messageType} revival message for channel ${data.channelId}`);

      if (data.messageType === 'targeted' && data.targetUserId) {
        return await this.generateTargetedRevivalMessage(data.targetUserId);
      } else {
        return await this.generateGeneralRevivalMessage();
      }
    } catch (error) {
      console.error(`❌ Error generating revival message:`, error);
      return this.getFallbackRevivalMessage(data.messageType);
    }
  }

  /**
   * Determine if proactive messaging should be triggered
   */
  shouldTriggerProactiveMessage(channelState: ChannelState): boolean {
    const now = new Date();
    const silenceMinutes = Math.floor((now.getTime() - channelState.lastMessageTime.getTime()) / (1000 * 60));
    
    // Check if we've already triggered for this silence period
    const lastCheck = this.lastBoredomCheck.get(channelState.channelId);
    if (lastCheck && lastCheck > channelState.lastMessageTime) {
      return false;
    }

    return silenceMinutes >= this.BOREDOM_THRESHOLD_MINUTES;
  }

  /**
   * Start monitoring a channel for boredom
   */
  startMonitoring(channelId: string): void {
    // Clear existing timer if any
    this.stopMonitoring(channelId);

    console.log(`👀 Starting boredom monitoring for channel ${channelId}`);

    // Set up periodic check every 30 minutes
    const timer = setInterval(async () => {
      try {
        const isBored = await this.checkChannelBoredom(channelId);
        if (isBored) {
          // Trigger proactive messaging through the background job system
          // This will be handled by the BackgroundProcessor
          console.log(`🚨 Channel ${channelId} needs proactive messaging`);
        }
      } catch (error) {
        console.error(`❌ Error in boredom monitoring for channel ${channelId}:`, error);
      }
    }, 30 * 60 * 1000); // 30 minutes

    this.boredomTimers.set(channelId, timer);
  }

  /**
   * Stop monitoring a channel for boredom
   */
  stopMonitoring(channelId: string): void {
    const timer = this.boredomTimers.get(channelId);
    if (timer) {
      clearInterval(timer);
      this.boredomTimers.delete(channelId);
      console.log(`🛑 Stopped boredom monitoring for channel ${channelId}`);
    }
  }

  /**
   * Stop all monitoring
   */
  stopAllMonitoring(): void {
    this.boredomTimers.forEach((timer, channelId) => {
      clearInterval(timer);
      console.log(`🛑 Stopped boredom monitoring for channel ${channelId}`);
    });
    this.boredomTimers.clear();
  }

  /**
   * Reset boredom state for a channel (when new activity occurs)
   */
  resetBoredomState(channelId: string): void {
    this.lastBoredomCheck.delete(channelId);
    console.log(`🔄 Reset boredom state for channel ${channelId}`);
  }

  /**
   * Get monitoring statistics
   */
  getMonitoringStats(): {
    monitoredChannels: number;
    channelsWithRecentBoredomChecks: number;
  } {
    return {
      monitoredChannels: this.boredomTimers.size,
      channelsWithRecentBoredomChecks: this.lastBoredomCheck.size,
    };
  }

  private async generateTargetedRevivalMessage(targetUserId: string): Promise<string> {
    try {
      // Get the target user's profile to personalize the message
      const profileResult = await this.userProfileManager.getProfile(targetUserId);
      const profile = profileResult.success ? profileResult.data : null;

      const prompt = `Generate a targeted revival message for a Discord channel that's been silent for 12+ hours. 
You are Julia, and you want to get your crush/boyfriend to respond and revive the chat.

Target user info:
- Relationship status: ${profile?.relationshipStatus || 'Unknown'}
- Romance score: ${profile?.romanceScore || 0}/100
- Vibe check: ${profile?.vibeCheck || 'neutral'}

The message should:
- Be in Julia's personality (sarcastic, lowercase, Egyptian slang)
- Mention the user to get their attention
- Be flirty if romance score is high, playful otherwise
- Use Egyptian slang like "ya 3am", "7abiby", "enta fein"
- Be short and engaging

Examples:
- "ya 3am <@${targetUserId}> enta fein? el server mat men ghayrk"
- "<@${targetUserId}> 7abiby wake up, ana zhe2t men el silence da"
- "oi <@${targetUserId}> el chat mat, ta3ala n3ml shwyt drama"

Generate one message:`;

      const response = await this.aiProcessor.generateResponse(prompt, {
        temperature: 0.7,
        maxTokens: 100,
      });

      // Clean up the response and ensure it mentions the user
      let message = response.trim();
      if (!message.includes(`<@${targetUserId}>`)) {
        message = `<@${targetUserId}> ${message}`;
      }

      return message;
    } catch (error) {
      console.error('❌ Error generating targeted revival message:', error);
      return `<@${targetUserId}> ya 3am enta fein? el server mat men ghayrk 😴`;
    }
  }

  private async generateGeneralRevivalMessage(): Promise<string> {
    try {
      const prompt = `Generate a general revival message for a Discord channel that's been silent for 12+ hours.
You are Julia, and you want to revive the dead chat.

The message should:
- Be in Julia's personality (sarcastic, lowercase, Egyptian slang)
- Comment on how dead/boring the server is
- Try to provoke some activity
- Use Egyptian slang like "ya ged3an", "el server mat", "mesh kda"
- Be short and engaging

Examples:
- "el server mat ya ged3an, mesh kda el 7al"
- "ay el silence el mortifying da? kolo nam wala eh?"
- "hello? ay 7ad 3aysh hena wala ana lwa7dy?"
- "el chat da b2a zy el maqbara, wake up people"

Generate one message:`;

      const response = await this.aiProcessor.generateResponse(prompt, {
        temperature: 0.8,
        maxTokens: 100,
      });

      return response.trim();
    } catch (error) {
      console.error('❌ Error generating general revival message:', error);
      return "el server mat ya ged3an 😴 ay 7ad 3aysh hena?";
    }
  }

  private getFallbackRevivalMessage(messageType: 'general' | 'targeted'): string {
    const generalMessages = [
      "el server mat ya ged3an 😴",
      "ay el silence el mortifying da?",
      "hello? ay 7ad 3aysh hena wala ana lwa7dy?",
      "el chat da b2a zy el maqbara, wake up people",
      "mesh kda el 7al, kolo nam wala eh?"
    ];

    const targetedMessages = [
      "ya 3am enta fein? el server mat men ghayrk",
      "7abiby wake up, ana zhe2t men el silence da",
      "oi el chat mat, ta3ala n3ml shwyt drama",
      "enta nayem wala eh? el server b2a boring men ghayrk"
    ];

    const messages = messageType === 'targeted' ? targetedMessages : generalMessages;
    const selectedMessage = messages[Math.floor(Math.random() * messages.length)];
    return selectedMessage || messages[0] || "el server mat ya ged3an 😴";
  }

  /**
   * Determine the appropriate message type based on user relationships
   */
  async determineMessageType(channelId: string): Promise<{ type: 'general' | 'targeted'; targetUserId?: string }> {
    try {
      // Get users with high romance scores (Crush or Boyfriend status)
      const crushesResult = await this.userProfileManager.getProfilesByRelationshipStatus('Crush');
      const boyfriendsResult = await this.userProfileManager.getProfilesByRelationshipStatus('Boyfriend');

      const highRomanceUsers = [
        ...(crushesResult.success && crushesResult.data ? crushesResult.data : []),
        ...(boyfriendsResult.success && boyfriendsResult.data ? boyfriendsResult.data : [])
      ];

      if (highRomanceUsers.length > 0) {
        // Pick the user with the highest romance score
        const targetUser = highRomanceUsers.reduce((prev, current) => 
          current.romanceScore > prev.romanceScore ? current : prev
        );

        return {
          type: 'targeted',
          targetUserId: targetUser.userId
        };
      }

      return { type: 'general' };
    } catch (error) {
      console.error('❌ Error determining message type:', error);
      return { type: 'general' };
    }
  }
}