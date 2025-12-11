/**
 * Message Routing Flow Tracker
 * Tracks and logs complete message processing flows with database operation correlation
 */

import { DatabaseOperation, MessageRoutingFlow } from './database-logger.js';
import { DatabaseIntegrationService } from './database-integration-service.js';

export interface MessageRoutingContext {
  messageId: string;
  userId: string;
  channelId: string;
  messageType: 'mention' | 'regular_message' | 'direct_message' | 'image_attachment' | 'emoji_reaction';
  messageContent: string;
  startTime: number;
}

export interface SmartFilterAnalysis {
  hasKeywords: boolean;
  hasNameMention: boolean;
  isSpam: boolean;
  probability: number;
  isReplyToJulia?: boolean;
  detectedKeywords?: string[];
  detectedNameVariations?: string[];
  entropy?: number;
}

export interface RoutingDecision {
  shouldRespond: boolean;
  reason: string;
  smartFilterAnalysis?: SmartFilterAnalysis;
}

export interface AIProcessingInfo {
  triggered: boolean;
  withDatabaseContext: boolean;
  responseGenerated: boolean;
  duration?: number;
  error?: string;
}

/**
 * Tracks message routing flows and correlates database operations
 */
export class MessageRoutingTracker {
  private activeFlows: Map<string, {
    context: MessageRoutingContext;
    routingDecision?: RoutingDecision;
    databaseOperations: {
      profileCheck?: DatabaseOperation;
      memoryRetrieval?: DatabaseOperation;
      memoryStorage?: DatabaseOperation;
      profileUpdate?: DatabaseOperation;
    };
    aiProcessing?: AIProcessingInfo;
    error?: string;
  }> = new Map();

  private databaseIntegration?: DatabaseIntegrationService;

  constructor(databaseIntegration?: DatabaseIntegrationService) {
    this.databaseIntegration = databaseIntegration;
    console.log(`🔄 [Routing-Tracker] Message routing tracker initialized`);
  }

  /**
   * Start tracking a message routing flow
   */
  startFlow(context: MessageRoutingContext): string {
    const flowId = `${context.messageId}_${Date.now()}`;
    
    this.activeFlows.set(flowId, {
      context,
      databaseOperations: {}
    });

    console.log(`🚀 [Routing-Tracker] Started tracking flow ${flowId} for ${context.messageType} from user ${context.userId}`);
    return flowId;
  }

  /**
   * Record routing decision from Smart Filter
   */
  recordRoutingDecision(flowId: string, decision: RoutingDecision): void {
    const flow = this.activeFlows.get(flowId);
    if (!flow) {
      console.warn(`⚠️ [Routing-Tracker] Flow not found: ${flowId}`);
      return;
    }

    flow.routingDecision = decision;
    
    const status = decision.shouldRespond ? '✅' : '🚫';
    console.log(`${status} [Routing-Tracker] Routing decision for ${flowId}: ${decision.shouldRespond ? 'RESPOND' : 'FILTER'} - ${decision.reason}`);
    
    if (decision.smartFilterAnalysis) {
      const analysis = decision.smartFilterAnalysis;
      console.log(`  📊 Smart Filter Analysis: keywords=${analysis.hasKeywords}, mention=${analysis.hasNameMention}, spam=${analysis.isSpam}, prob=${(analysis.probability * 100).toFixed(1)}%`);
    }
  }

  /**
   * Record database operation in the flow
   */
  recordDatabaseOperation(
    flowId: string, 
    operationType: 'profileCheck' | 'memoryRetrieval' | 'memoryStorage' | 'profileUpdate',
    operation: DatabaseOperation
  ): void {
    const flow = this.activeFlows.get(flowId);
    if (!flow) {
      console.warn(`⚠️ [Routing-Tracker] Flow not found for DB operation: ${flowId}`);
      return;
    }

    flow.databaseOperations[operationType] = operation;
    
    const status = operation.success ? '✅' : '❌';
    const duration = operation.duration ? ` (${operation.duration}ms)` : '';
    console.log(`${status} [Routing-Tracker] DB operation ${operationType} recorded for ${flowId}${duration}`);
  }

  /**
   * Record AI processing information
   */
  recordAIProcessing(flowId: string, aiInfo: AIProcessingInfo): void {
    const flow = this.activeFlows.get(flowId);
    if (!flow) {
      console.warn(`⚠️ [Routing-Tracker] Flow not found for AI processing: ${flowId}`);
      return;
    }

    flow.aiProcessing = aiInfo;
    
    const status = aiInfo.triggered ? (aiInfo.responseGenerated ? '✅' : '⚠️') : '⏭️';
    const context = aiInfo.withDatabaseContext ? 'with DB context' : 'without DB context';
    const duration = aiInfo.duration ? ` (${aiInfo.duration}ms)` : '';
    console.log(`${status} [Routing-Tracker] AI processing for ${flowId}: ${aiInfo.triggered ? `triggered ${context}` : 'not triggered'}${duration}`);
  }

  /**
   * Record an error in the flow
   */
  recordError(flowId: string, error: string): void {
    const flow = this.activeFlows.get(flowId);
    if (!flow) {
      console.warn(`⚠️ [Routing-Tracker] Flow not found for error: ${flowId}`);
      return;
    }

    flow.error = error;
    console.error(`❌ [Routing-Tracker] Error recorded for ${flowId}: ${error}`);
  }

  /**
   * Complete and log the message routing flow
   */
  completeFlow(flowId: string): void {
    const flow = this.activeFlows.get(flowId);
    if (!flow) {
      console.warn(`⚠️ [Routing-Tracker] Flow not found for completion: ${flowId}`);
      return;
    }

    const totalDuration = Date.now() - flow.context.startTime;
    const success = !flow.error;

    // Create the complete routing flow log
    const routingFlow: MessageRoutingFlow = {
      messageId: flow.context.messageId,
      userId: flow.context.userId,
      channelId: flow.context.channelId,
      messageType: flow.context.messageType,
      routingDecision: flow.routingDecision || {
        shouldRespond: false,
        reason: 'No routing decision recorded'
      },
      databaseOperations: flow.databaseOperations,
      aiProcessing: flow.aiProcessing,
      totalDuration,
      timestamp: new Date(),
      success,
      error: flow.error
    };

    // Log the complete flow
    if (this.databaseIntegration) {
      this.databaseIntegration.logMessageRoutingFlow(routingFlow);
    }

    // Clean up the active flow
    this.activeFlows.delete(flowId);

    const status = success ? '✅' : '❌';
    const dbOpsCount = Object.values(flow.databaseOperations).filter(op => op !== undefined).length;
    console.log(`${status} [Routing-Tracker] Completed flow ${flowId} - ${dbOpsCount} DB ops, ${totalDuration}ms total`);
  }

  /**
   * Get active flow count for monitoring
   */
  getActiveFlowCount(): number {
    return this.activeFlows.size;
  }

  /**
   * Get active flows for debugging
   */
  getActiveFlows(): string[] {
    return Array.from(this.activeFlows.keys());
  }

  /**
   * Clean up stale flows (older than 5 minutes)
   */
  cleanupStaleFlows(): void {
    const fiveMinutesAgo = Date.now() - (5 * 60 * 1000);
    let cleanedCount = 0;

    for (const [flowId, flow] of this.activeFlows.entries()) {
      if (flow.context.startTime < fiveMinutesAgo) {
        // Complete the stale flow with an error
        this.recordError(flowId, 'Flow timeout - cleaned up as stale');
        this.completeFlow(flowId);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      console.log(`🧹 [Routing-Tracker] Cleaned up ${cleanedCount} stale flows`);
    }
  }

  /**
   * Set database integration service
   */
  setDatabaseIntegration(databaseIntegration: DatabaseIntegrationService): void {
    this.databaseIntegration = databaseIntegration;
    console.log(`🔗 [Routing-Tracker] Database integration service connected`);
  }

  /**
   * Get flow statistics
   */
  getFlowStats(): {
    activeFlows: number;
    totalFlowsProcessed: number;
    averageFlowDuration: number;
  } {
    // This is a simple implementation - in a real system you'd want to track more metrics
    return {
      activeFlows: this.activeFlows.size,
      totalFlowsProcessed: 0, // Would need to track this over time
      averageFlowDuration: 0  // Would need to calculate from completed flows
    };
  }
}