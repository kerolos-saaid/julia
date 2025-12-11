/**
 * ChannelStateManager - CRUD operations for channel states
 * Handles channel activity tracking and silence detection
 */

import { getSupabaseClient, SupabaseClientType } from './supabase-client.js';
import { 
  ChannelState, 
  MessageBuffer, 
  DatabaseResult 
} from './interfaces.js';
import { 
  validateChannelState, 
  validateChannelId,
  ValidationError 
} from './validation.js';

export class ChannelStateManager {
  private client: SupabaseClientType;

  constructor() {
    this.client = getSupabaseClient();
  }

  /**
   * Get or create channel state
   */
  async getChannelState(channelId: string): Promise<DatabaseResult<ChannelState>> {
    try {
      validateChannelId(channelId);

      const { data, error } = await this.client
        .from('channel_states')
        .select('*')
        .eq('channel_id', channelId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No rows found - create a new channel state
          return await this.createChannelState(channelId);
        }
        return { success: false, error: `Failed to fetch channel state: ${error.message}` };
      }

      return { 
        success: true, 
        data: this.mapRowToChannelState(data) 
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Channel state retrieval failed: ${message}` };
    }
  }

  /**
   * Create a new channel state
   */
  async createChannelState(channelId: string): Promise<DatabaseResult<ChannelState>> {
    try {
      validateChannelId(channelId);

      const now = new Date();
      const channelState: ChannelState = {
        channelId,
        lastMessageTime: now,
        messageBuffer: [],
        silenceDuration: 0,
      };

      validateChannelState(channelState);

      const { data, error } = await this.client
        .from('channel_states')
        .insert({
          channel_id: channelId,
          last_message_time: now.toISOString(),
          message_buffer: [],
          silence_duration: 0,
        })
        .select()
        .single();

      if (error) {
        return { success: false, error: `Failed to create channel state: ${error.message}` };
      }

      return { 
        success: true, 
        data: this.mapRowToChannelState(data) 
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Channel state creation failed: ${message}` };
    }
  }

  /**
   * Update channel state with new message activity
   */
  async updateChannelActivity(
    channelId: string, 
    userId: string, 
    content: string, 
    isMention: boolean = false
  ): Promise<DatabaseResult<ChannelState>> {
    try {
      validateChannelId(channelId);

      const currentState = await this.getChannelState(channelId);
      if (!currentState.success || !currentState.data) {
        return { success: false, error: 'Failed to get current channel state' };
      }

      const now = new Date();
      const newMessage: MessageBuffer = {
        userId,
        content: content.substring(0, 100), // Limit content length in buffer
        timestamp: now,
        isMention,
      };

      // Add new message to buffer and keep only last 10 messages
      const updatedBuffer = [...currentState.data.messageBuffer, newMessage].slice(-10);

      // Reset silence duration since there's new activity
      const { data, error } = await this.client
        .from('channel_states')
        .update({
          last_message_time: now.toISOString(),
          message_buffer: updatedBuffer,
          silence_duration: 0,
        })
        .eq('channel_id', channelId)
        .select()
        .single();

      if (error) {
        return { success: false, error: `Failed to update channel activity: ${error.message}` };
      }

      return { 
        success: true, 
        data: this.mapRowToChannelState(data) 
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Channel activity update failed: ${message}` };
    }
  }

  /**
   * Update silence duration for a channel
   */
  async updateSilenceDuration(channelId: string): Promise<DatabaseResult<ChannelState>> {
    try {
      validateChannelId(channelId);

      const currentState = await this.getChannelState(channelId);
      if (!currentState.success || !currentState.data) {
        return { success: false, error: 'Failed to get current channel state' };
      }

      const now = new Date();
      const lastMessageTime = currentState.data.lastMessageTime;
      const silenceDurationMinutes = Math.floor((now.getTime() - lastMessageTime.getTime()) / (1000 * 60));

      const { data, error } = await this.client
        .from('channel_states')
        .update({
          silence_duration: silenceDurationMinutes,
        })
        .eq('channel_id', channelId)
        .select()
        .single();

      if (error) {
        return { success: false, error: `Failed to update silence duration: ${error.message}` };
      }

      return { 
        success: true, 
        data: this.mapRowToChannelState(data) 
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Silence duration update failed: ${message}` };
    }
  }

  /**
   * Get all channels that have been silent for more than the specified duration
   */
  async getSilentChannels(silenceThresholdMinutes: number = 720): Promise<DatabaseResult<ChannelState[]>> {
    try {
      // First update all silence durations
      await this.updateAllSilenceDurations();

      const { data, error } = await this.client
        .from('channel_states')
        .select('*')
        .gte('silence_duration', silenceThresholdMinutes)
        .order('silence_duration', { ascending: false });

      if (error) {
        return { success: false, error: `Failed to get silent channels: ${error.message}` };
      }

      const channels = data.map(row => this.mapRowToChannelState(row));
      return { success: true, data: channels };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Silent channels query failed: ${message}` };
    }
  }

  /**
   * Get recent message activity for a channel
   */
  async getRecentActivity(channelId: string): Promise<DatabaseResult<MessageBuffer[]>> {
    try {
      validateChannelId(channelId);

      const channelState = await this.getChannelState(channelId);
      if (!channelState.success || !channelState.data) {
        return { success: false, error: 'Channel state not found' };
      }

      return { 
        success: true, 
        data: channelState.data.messageBuffer 
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Recent activity query failed: ${message}` };
    }
  }

  /**
   * Delete channel state
   */
  async deleteChannelState(channelId: string): Promise<DatabaseResult<boolean>> {
    try {
      validateChannelId(channelId);

      const { error } = await this.client
        .from('channel_states')
        .delete()
        .eq('channel_id', channelId);

      if (error) {
        return { success: false, error: `Failed to delete channel state: ${error.message}` };
      }

      return { success: true, data: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Channel state deletion failed: ${message}` };
    }
  }

  /**
   * Get statistics about all channel states
   */
  async getChannelStats(): Promise<DatabaseResult<{
    totalChannels: number;
    activeChannels: number;
    silentChannels: number;
    averageSilenceDuration: number;
  }>> {
    try {
      // Update all silence durations first
      await this.updateAllSilenceDurations();

      const { data, error } = await this.client
        .from('channel_states')
        .select('silence_duration');

      if (error) {
        return { success: false, error: `Failed to get channel stats: ${error.message}` };
      }

      const totalChannels = data.length;
      const silentChannels = data.filter(row => row.silence_duration > 720).length; // 12 hours
      const activeChannels = totalChannels - silentChannels;
      const averageSilenceDuration = totalChannels > 0 
        ? data.reduce((sum, row) => sum + row.silence_duration, 0) / totalChannels 
        : 0;

      return {
        success: true,
        data: {
          totalChannels,
          activeChannels,
          silentChannels,
          averageSilenceDuration,
        }
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Channel stats query failed: ${message}` };
    }
  }

  /**
   * Update silence durations for all channels
   */
  private async updateAllSilenceDurations(): Promise<void> {
    try {
      const { data } = await this.client
        .from('channel_states')
        .select('channel_id, last_message_time');

      if (!data) return;

      const now = new Date();
      const updates = data.map(row => {
        const lastMessageTime = new Date(row.last_message_time);
        const silenceDurationMinutes = Math.floor((now.getTime() - lastMessageTime.getTime()) / (1000 * 60));
        
        return {
          channel_id: row.channel_id,
          silence_duration: silenceDurationMinutes,
        };
      });

      // Update in batches to avoid overwhelming the database
      for (const update of updates) {
        await this.client
          .from('channel_states')
          .update({ silence_duration: update.silence_duration })
          .eq('channel_id', update.channel_id);
      }
    } catch (error) {
      console.error('Failed to update all silence durations:', error);
    }
  }

  /**
   * Map database row to ChannelState interface
   */
  private mapRowToChannelState(row: any): ChannelState {
    return {
      channelId: row.channel_id,
      lastMessageTime: new Date(row.last_message_time),
      messageBuffer: row.message_buffer || [],
      silenceDuration: row.silence_duration,
    };
  }
}