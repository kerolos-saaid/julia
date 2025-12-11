/**
 * Background Processor - Main orchestrator for all background processing systems
 * Coordinates impression analysis, boredom monitoring, and proactive messaging
 */

import { 
  BackgroundProcessor, 
  ProcessorStats, 
  MessageForAnalysis,
  ImpressionAnalysisData,
  BoredomCheckData,
  ProactiveMessageData,
  JobResult
} from './interfaces.js';
import { InMemoryJobQueue } from './job-queue.js';
import { UserImpressionAnalyzer } from './impression-analyzer.js';
import { ChannelBoredomMonitor } from './boredom-monitor.js';
import { UserProfileManager } from '../database/user-profile-manager.js';
import { ChannelStateManager } from '../database/channel-state-manager.js';
import { AIProcessor } from '../ai/processor.js';

export class JuliaBackgroundProcessor implements BackgroundProcessor {
  private jobQueue: InMemoryJobQueue;
  private impressionAnalyzer: UserImpressionAnalyzer;
  private boredomMonitor: ChannelBoredomMonitor;
  private userProfileManager: UserProfileManager;
  private channelStateManager: ChannelStateManager;
  private aiProcessor: AIProcessor;
  
  private isRunning = false;
  private startTime?: Date;
  private stats = {
    impressionAnalysisCount: 0,
    boredomChecksCount: 0,
    proactiveMessagesCount: 0,
  };

  // Callback for sending messages to Discord
  private messageCallback?: (channelId: string, content: string) => Promise<void>;

  constructor(
    userProfileManager: UserProfileManager,
    channelStateManager: ChannelStateManager,
    aiProcessor: AIProcessor
  ) {
    this.userProfileManager = userProfileManager;
    this.channelStateManager = channelStateManager;
    this.aiProcessor = aiProcessor;
    
    this.jobQueue = new InMemoryJobQueue();
    this.impressionAnalyzer = new UserImpressionAnalyzer(aiProcessor);
    this.boredomMonitor = new ChannelBoredomMonitor(
      channelStateManager,
      userProfileManager,
      aiProcessor
    );

    this.setupJobHandlers();
  }

  /**
   * Set callback for sending messages to Discord
   */
  setMessageCallback(callback: (channelId: string, content: string) => Promise<void>): void {
    this.messageCallback = callback;
  }

  /**
   * Start all background processing systems
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('⚠️ Background processor is already running');
      return;
    }

    this.isRunning = true;
    this.startTime = new Date();
    
    console.log('🚀 Starting Julia Background Processor');
    
    // Start the job queue
    this.jobQueue.start();
    
    // Start periodic cleanup
    this.startPeriodicCleanup();
    
    console.log('✅ Background processor started successfully');
  }

  /**
   * Stop all background processing systems
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      console.log('⚠️ Background processor is not running');
      return;
    }

    this.isRunning = false;
    
    console.log('🛑 Stopping Julia Background Processor');
    
    // Stop the job queue
    this.jobQueue.stop();
    
    // Stop boredom monitoring
    this.boredomMonitor.stopAllMonitoring();
    
    console.log('✅ Background processor stopped successfully');
  }

  /**
   * Schedule impression analysis for a user
   */
  async scheduleImpressionAnalysis(userId: string, messages: MessageForAnalysis[]): Promise<void> {
    try {
      // Get current user profile
      const profileResult = await this.userProfileManager.getProfile(userId);
      if (!profileResult.success || !profileResult.data) {
        console.error(`❌ Could not get profile for user ${userId}`);
        return;
      }

      const analysisData: ImpressionAnalysisData = {
        userId,
        messages,
        currentProfile: profileResult.data,
      };

      await this.jobQueue.addJob('impression_analysis', analysisData, {
        priority: 5, // High priority for user interactions
      });

      console.log(`📋 Scheduled impression analysis for user ${userId} with ${messages.length} messages`);
    } catch (error) {
      console.error(`❌ Error scheduling impression analysis for user ${userId}:`, error);
    }
  }

  /**
   * Schedule boredom check for a channel
   */
  async scheduleBoredomCheck(channelId: string): Promise<void> {
    try {
      const boredomData: BoredomCheckData = {
        channelId,
        lastMessageTime: new Date(),
        silenceThresholdMinutes: 720, // 12 hours
      };

      await this.jobQueue.addJob('boredom_check', boredomData, {
        priority: 3, // Medium priority
        delay: 30 * 60 * 1000, // Check after 30 minutes
      });

      console.log(`📋 Scheduled boredom check for channel ${channelId}`);
    } catch (error) {
      console.error(`❌ Error scheduling boredom check for channel ${channelId}:`, error);
    }
  }

  /**
   * Handle new message for impression analysis tracking
   */
  async handleNewMessage(
    userId: string, 
    content: string, 
    channelId: string, 
    isMention: boolean = false
  ): Promise<void> {
    try {
      // Update channel activity
      await this.channelStateManager.updateChannelActivity(channelId, userId, content, isMention);
      
      // Reset boredom state since there's new activity
      this.boredomMonitor.resetBoredomState(channelId);

      // Check if we should trigger impression analysis
      if (this.impressionAnalyzer.shouldTriggerAnalysis(userId, 1)) {
        // Get recent messages for analysis (this is a simplified version)
        const message: MessageForAnalysis = {
          content,
          timestamp: new Date(),
          isMention,
          channelId,
        };

        await this.scheduleImpressionAnalysis(userId, [message]);
      }

      // Schedule a boredom check for later
      await this.scheduleBoredomCheck(channelId);
    } catch (error) {
      console.error(`❌ Error handling new message from user ${userId}:`, error);
    }
  }

  /**
   * Get processing statistics
   */
  async getStats(): Promise<ProcessorStats> {
    const queueStats = await this.jobQueue.getStats();
    const uptime = this.startTime ? Date.now() - this.startTime.getTime() : 0;

    return {
      jobQueue: queueStats,
      impressionAnalysisCount: this.stats.impressionAnalysisCount,
      boredomChecksCount: this.stats.boredomChecksCount,
      proactiveMessagesCount: this.stats.proactiveMessagesCount,
      uptime,
    };
  }

  /**
   * Get impression analyzer instance (for external access)
   */
  getImpressionAnalyzer(): UserImpressionAnalyzer {
    return this.impressionAnalyzer;
  }

  /**
   * Get boredom monitor instance (for external access)
   */
  getBoredomMonitor(): ChannelBoredomMonitor {
    return this.boredomMonitor;
  }

  private setupJobHandlers(): void {
    // Handle impression analysis jobs
    this.jobQueue.registerHandler('impression_analysis', async (job) => {
      try {
        const data = job.data as ImpressionAnalysisData;
        console.log(`🔍 Processing impression analysis for user ${data.userId}`);

        // Perform the analysis
        const analysis = await this.impressionAnalyzer.analyzeInteractions(data);

        // Update the user profile based on analysis
        const updateResult = await this.userProfileManager.analyzeAndUpdateProfile(
          data.userId,
          analysis
        );

        if (!updateResult.success) {
          throw new Error(`Failed to update profile: ${updateResult.error}`);
        }

        this.stats.impressionAnalysisCount++;
        console.log(`✅ Impression analysis completed for user ${data.userId}`);

        return { success: true, data: analysis };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(`❌ Impression analysis failed:`, errorMessage);
        return { success: false, error: errorMessage, shouldRetry: true };
      }
    });

    // Handle boredom check jobs
    this.jobQueue.registerHandler('boredom_check', async (job) => {
      try {
        const data = job.data as BoredomCheckData;
        console.log(`😴 Processing boredom check for channel ${data.channelId}`);

        const isBored = await this.boredomMonitor.checkChannelBoredom(data.channelId);

        if (isBored) {
          // Determine message type and schedule proactive message
          const messageInfo = await this.boredomMonitor.determineMessageType(data.channelId);
          
          const proactiveData: ProactiveMessageData = {
            channelId: data.channelId,
            messageType: messageInfo.type,
            targetUserId: messageInfo.targetUserId,
            reason: 'boredom',
          };

          // Schedule proactive message job
          await this.jobQueue.addJob('proactive_message', proactiveData, {
            priority: 7, // High priority for proactive messages
          });
        }

        this.stats.boredomChecksCount++;
        console.log(`✅ Boredom check completed for channel ${data.channelId}, bored: ${isBored}`);

        return { success: true, data: { isBored } };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(`❌ Boredom check failed:`, errorMessage);
        return { success: false, error: errorMessage, shouldRetry: true };
      }
    });

    // Handle proactive message jobs
    this.jobQueue.registerHandler('proactive_message', async (job) => {
      try {
        const data = job.data as ProactiveMessageData;
        console.log(`💬 Processing proactive message for channel ${data.channelId}`);

        // Generate the revival message
        const message = await this.boredomMonitor.generateRevivalMessage(data);

        // Send the message if callback is available
        if (this.messageCallback) {
          await this.messageCallback(data.channelId, message);
          console.log(`📤 Sent proactive message to channel ${data.channelId}: ${message}`);
        } else {
          console.log(`⚠️ No message callback set, would send: ${message}`);
        }

        this.stats.proactiveMessagesCount++;
        console.log(`✅ Proactive message completed for channel ${data.channelId}`);

        return { success: true, data: { message } };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(`❌ Proactive message failed:`, errorMessage);
        return { success: false, error: errorMessage, shouldRetry: true };
      }
    });
  }

  private startPeriodicCleanup(): void {
    // Clean up old jobs every hour
    setInterval(() => {
      if (this.isRunning) {
        this.jobQueue.cleanup(24); // Clean jobs older than 24 hours
      }
    }, 60 * 60 * 1000); // 1 hour
  }
}