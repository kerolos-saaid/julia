/**
 * Database Logger Service
 * Comprehensive logging system for all database operations with performance monitoring
 */

export interface DatabaseOperation {
  type: 'profile_create' | 'profile_update' | 'profile_lookup' | 'memory_store' | 'memory_retrieve' | 'embedding_generate' | 'vector_search' | 'channel_update' | 'channel_activity_get' | 'channel_state_get';
  userId?: string;
  messageId?: string;
  channelId?: string;
  timestamp: Date;
  duration?: number;
  success: boolean;
  details: Record<string, any>;
  error?: string;
}

export interface ProfileOperation {
  type: 'create' | 'update' | 'lookup';
  userId: string;
  fieldsUpdated?: string[];
  oldValues?: Partial<any>;
  newValues?: Partial<any>;
  timestamp: Date;
  duration: number;
  success: boolean;
  error?: string;
}

export interface MemoryOperation {
  type: 'store' | 'retrieve' | 'search';
  userId: string;
  query?: string;
  factsExtracted?: number;
  memoriesFound?: number;
  searchType?: 'keyword' | 'semantic' | 'hybrid';
  timestamp: Date;
  duration: number;
  success: boolean;
  error?: string;
}

export interface VectorOperation {
  type: 'embedding_generate' | 'similarity_search' | 'hybrid_search';
  textLength?: number;
  embeddingDimensions?: number;
  vectorsCompared?: number;
  similarityThreshold?: number;
  topResults?: number;
  model?: string;
  timestamp: Date;
  duration: number;
  success: boolean;
  error?: string;
}

export interface IntegrationFlow {
  messageId: string;
  userId: string;
  flowType: 'mention' | 'regular_message' | 'direct_message' | 'image_attachment';
  smartFilterDecision: boolean;
  databaseOperations: DatabaseOperation[];
  totalDuration: number;
  timestamp: Date;
}

export interface MessageRoutingFlow {
  messageId: string;
  userId: string;
  channelId: string;
  messageType: 'mention' | 'regular_message' | 'direct_message' | 'image_attachment' | 'emoji_reaction';
  routingDecision: {
    shouldRespond: boolean;
    reason: string;
    smartFilterAnalysis?: {
      hasKeywords: boolean;
      hasNameMention: boolean;
      isSpam: boolean;
      probability: number;
      isReplyToJulia?: boolean;
    };
  };
  databaseOperations: {
    profileCheck?: DatabaseOperation;
    memoryRetrieval?: DatabaseOperation;
    memoryStorage?: DatabaseOperation;
    profileUpdate?: DatabaseOperation;
  };
  aiProcessing?: {
    triggered: boolean;
    withDatabaseContext: boolean;
    responseGenerated: boolean;
    duration?: number;
  };
  totalDuration: number;
  timestamp: Date;
  success: boolean;
  error?: string;
}

export interface DatabaseError {
  type: 'connection' | 'operation' | 'timeout' | 'validation';
  operation: string;
  userId?: string;
  error: string;
  timestamp: Date;
  context?: Record<string, any>;
}

export interface OperationMetrics {
  totalOperations: number;
  successfulOperations: number;
  failedOperations: number;
  averageDuration: number;
  operationsByType: Record<string, number>;
  errorsByType: Record<string, number>;
  timeframe: string;
}

/**
 * Comprehensive database logging service with performance monitoring
 */
export class DatabaseLogger {
  private operationTimers: Map<string, { startTime: number; operation: string }> = new Map();
  private operationLogs: DatabaseOperation[] = [];
  private profileLogs: ProfileOperation[] = [];
  private memoryLogs: MemoryOperation[] = [];
  private vectorLogs: VectorOperation[] = [];
  private integrationFlows: IntegrationFlow[] = [];
  private messageRoutingFlows: MessageRoutingFlow[] = [];
  private errorLogs: DatabaseError[] = [];

  // Performance tracking
  private performanceMetrics: Map<string, { count: number; totalDuration: number; successCount: number }> = new Map();

  constructor() {
    console.log(`📊 [DB-Logger] Database logger initialized`);
  }

  // ===== TIMER OPERATIONS =====

  /**
   * Start timing a database operation
   */
  startTimer(operationId: string, operation?: string): string {
    const timerId = `${operationId}_${Date.now()}`;
    this.operationTimers.set(timerId, {
      startTime: Date.now(),
      operation: operation || operationId
    });
    
    console.log(`⏱️ [DB-Logger] Started timer for operation: ${operationId}`);
    return timerId;
  }

  /**
   * End timing and log performance metrics
   */
  endTimer(timerId: string, success: boolean, details?: any): void {
    const timer = this.operationTimers.get(timerId);
    if (!timer) {
      console.warn(`⚠️ [DB-Logger] Timer not found: ${timerId}`);
      return;
    }

    const duration = Date.now() - timer.startTime;
    this.operationTimers.delete(timerId);

    // Update performance metrics
    const operation = timer.operation;
    const metrics = this.performanceMetrics.get(operation) || { count: 0, totalDuration: 0, successCount: 0 };
    metrics.count++;
    metrics.totalDuration += duration;
    if (success) metrics.successCount++;
    this.performanceMetrics.set(operation, metrics);

    console.log(`⏱️ [DB-Logger] Operation ${operation} completed in ${duration}ms - Success: ${success}`);

    // Log the operation
    this.logDatabaseOperation({
      type: operation as any,
      timestamp: new Date(),
      duration,
      success,
      details: details || {},
      error: success ? undefined : 'Operation failed'
    });
  }

  // ===== OPERATION LOGGING =====

  /**
   * Log general database operation
   */
  logDatabaseOperation(operation: DatabaseOperation): void {
    this.operationLogs.push(operation);
    
    // Keep only last 1000 operations to prevent memory issues
    if (this.operationLogs.length > 1000) {
      this.operationLogs = this.operationLogs.slice(-1000);
    }

    const status = operation.success ? '✅' : '❌';
    const duration = operation.duration ? ` (${operation.duration}ms)` : '';
    console.log(`${status} [DB-Logger] ${operation.type} operation for user ${operation.userId}${duration}`);
  }

  /**
   * Log profile-specific operation
   */
  logProfileOperation(operation: ProfileOperation): void {
    this.profileLogs.push(operation);
    
    // Keep only last 500 profile operations
    if (this.profileLogs.length > 500) {
      this.profileLogs = this.profileLogs.slice(-500);
    }

    const status = operation.success ? '✅' : '❌';
    const fields = operation.fieldsUpdated ? ` [${operation.fieldsUpdated.join(', ')}]` : '';
    console.log(`${status} [DB-Logger] Profile ${operation.type} for user ${operation.userId}${fields} (${operation.duration}ms)`);

    // Also log as general database operation
    this.logDatabaseOperation({
      type: `profile_${operation.type}` as any,
      userId: operation.userId,
      timestamp: operation.timestamp,
      duration: operation.duration,
      success: operation.success,
      details: {
        fieldsUpdated: operation.fieldsUpdated,
        oldValues: operation.oldValues,
        newValues: operation.newValues
      },
      error: operation.error
    });
  }

  /**
   * Log memory-specific operation
   */
  logMemoryOperation(operation: MemoryOperation): void {
    this.memoryLogs.push(operation);
    
    // Keep only last 500 memory operations
    if (this.memoryLogs.length > 500) {
      this.memoryLogs = this.memoryLogs.slice(-500);
    }

    const status = operation.success ? '✅' : '❌';
    const details = operation.type === 'store' 
      ? ` [${operation.factsExtracted} facts]`
      : operation.type === 'retrieve' 
        ? ` [${operation.memoriesFound} found]`
        : '';
    console.log(`${status} [DB-Logger] Memory ${operation.type} for user ${operation.userId}${details} (${operation.duration}ms)`);

    // Also log as general database operation
    this.logDatabaseOperation({
      type: `memory_${operation.type}` as any,
      userId: operation.userId,
      timestamp: operation.timestamp,
      duration: operation.duration,
      success: operation.success,
      details: {
        query: operation.query,
        factsExtracted: operation.factsExtracted,
        memoriesFound: operation.memoriesFound,
        searchType: operation.searchType
      },
      error: operation.error
    });
  }

  /**
   * Log vector-specific operation
   */
  logVectorOperation(operation: VectorOperation): void {
    this.vectorLogs.push(operation);
    
    // Keep only last 500 vector operations
    if (this.vectorLogs.length > 500) {
      this.vectorLogs = this.vectorLogs.slice(-500);
    }

    const status = operation.success ? '✅' : '❌';
    const details = operation.type === 'embedding_generate'
      ? ` [${operation.textLength} chars → ${operation.embeddingDimensions}D]`
      : operation.type === 'similarity_search'
        ? ` [${operation.vectorsCompared} vectors, top ${operation.topResults}]`
        : '';
    console.log(`${status} [DB-Logger] Vector ${operation.type}${details} (${operation.duration}ms)`);

    // Also log as general database operation
    this.logDatabaseOperation({
      type: operation.type as any,
      timestamp: operation.timestamp,
      duration: operation.duration,
      success: operation.success,
      details: {
        textLength: operation.textLength,
        embeddingDimensions: operation.embeddingDimensions,
        vectorsCompared: operation.vectorsCompared,
        similarityThreshold: operation.similarityThreshold,
        topResults: operation.topResults,
        model: operation.model
      },
      error: operation.error
    });
  }

  /**
   * Log integration flow (complete message processing)
   */
  logIntegrationFlow(flow: IntegrationFlow): void {
    this.integrationFlows.push(flow);
    
    // Keep only last 200 flows
    if (this.integrationFlows.length > 200) {
      this.integrationFlows = this.integrationFlows.slice(-200);
    }

    const dbOpsCount = flow.databaseOperations.length;
    const filterStatus = flow.smartFilterDecision ? 'approved' : 'filtered';
    console.log(`🔄 [DB-Logger] Integration flow ${flow.flowType} for user ${flow.userId} - ${filterStatus}, ${dbOpsCount} DB ops (${flow.totalDuration}ms)`);
  }

  /**
   * Log message routing flow with database operation correlation
   */
  logMessageRoutingFlow(flow: MessageRoutingFlow): void {
    this.messageRoutingFlows.push(flow);
    
    // Keep only last 200 routing flows
    if (this.messageRoutingFlows.length > 200) {
      this.messageRoutingFlows = this.messageRoutingFlows.slice(-200);
    }

    const status = flow.success ? '✅' : '❌';
    const responseStatus = flow.routingDecision.shouldRespond ? 'responded' : 'filtered';
    const dbOpsCount = Object.values(flow.databaseOperations).filter(op => op !== undefined).length;
    const aiStatus = flow.aiProcessing?.triggered ? 
      (flow.aiProcessing.withDatabaseContext ? 'AI+DB' : 'AI-only') : 'no-AI';
    
    console.log(`${status} [DB-Logger] Message routing ${flow.messageType} for user ${flow.userId} - ${responseStatus}, ${dbOpsCount} DB ops, ${aiStatus} (${flow.totalDuration}ms)`);
    
    // Log detailed routing decision
    if (flow.routingDecision.smartFilterAnalysis) {
      const analysis = flow.routingDecision.smartFilterAnalysis;
      console.log(`  📊 Smart Filter: keywords=${analysis.hasKeywords}, mention=${analysis.hasNameMention}, spam=${analysis.isSpam}, prob=${(analysis.probability * 100).toFixed(1)}%`);
    }
    
    // Log database operations correlation
    if (dbOpsCount > 0) {
      console.log(`  🔗 DB Operations: ${Object.keys(flow.databaseOperations).filter(key => flow.databaseOperations[key as keyof typeof flow.databaseOperations]).join(', ')}`);
    }
  }

  /**
   * Log database error
   */
  logError(error: DatabaseError): void {
    this.errorLogs.push(error);
    
    // Keep only last 200 errors
    if (this.errorLogs.length > 200) {
      this.errorLogs = this.errorLogs.slice(-200);
    }

    console.error(`❌ [DB-Logger] Database error [${error.type}] in ${error.operation}: ${error.error}`);
  }

  // ===== PERFORMANCE MONITORING =====

  /**
   * Log performance metrics
   */
  logPerformanceMetrics(operation: string, duration: number, success: boolean, details?: any): void {
    const metrics = this.performanceMetrics.get(operation) || { count: 0, totalDuration: 0, successCount: 0 };
    metrics.count++;
    metrics.totalDuration += duration;
    if (success) metrics.successCount++;
    this.performanceMetrics.set(operation, metrics);

    console.log(`📊 [DB-Logger] Performance: ${operation} - ${duration}ms (avg: ${(metrics.totalDuration / metrics.count).toFixed(1)}ms)`);
  }

  /**
   * Get operation metrics for specified timeframe
   */
  getOperationMetrics(timeframe: 'hour' | 'day' | 'week' = 'hour'): OperationMetrics {
    const now = new Date();
    const cutoffTime = new Date();
    
    switch (timeframe) {
      case 'hour':
        cutoffTime.setHours(now.getHours() - 1);
        break;
      case 'day':
        cutoffTime.setDate(now.getDate() - 1);
        break;
      case 'week':
        cutoffTime.setDate(now.getDate() - 7);
        break;
    }

    const recentOperations = this.operationLogs.filter(op => op.timestamp >= cutoffTime);
    const successfulOps = recentOperations.filter(op => op.success);
    const failedOps = recentOperations.filter(op => !op.success);

    const operationsByType: Record<string, number> = {};
    const errorsByType: Record<string, number> = {};

    recentOperations.forEach(op => {
      operationsByType[op.type] = (operationsByType[op.type] || 0) + 1;
      if (!op.success && op.error) {
        errorsByType[op.error] = (errorsByType[op.error] || 0) + 1;
      }
    });

    const totalDuration = recentOperations
      .filter(op => op.duration)
      .reduce((sum, op) => sum + (op.duration || 0), 0);
    
    const avgDuration = recentOperations.length > 0 ? totalDuration / recentOperations.length : 0;

    return {
      totalOperations: recentOperations.length,
      successfulOperations: successfulOps.length,
      failedOperations: failedOps.length,
      averageDuration: avgDuration,
      operationsByType,
      errorsByType,
      timeframe
    };
  }

  /**
   * Get recent operation logs
   */
  getRecentOperations(limit: number = 50): DatabaseOperation[] {
    return this.operationLogs.slice(-limit);
  }

  /**
   * Get recent profile operations
   */
  getRecentProfileOperations(limit: number = 20): ProfileOperation[] {
    return this.profileLogs.slice(-limit);
  }

  /**
   * Get recent memory operations
   */
  getRecentMemoryOperations(limit: number = 20): MemoryOperation[] {
    return this.memoryLogs.slice(-limit);
  }

  /**
   * Get recent vector operations
   */
  getRecentVectorOperations(limit: number = 20): VectorOperation[] {
    return this.vectorLogs.slice(-limit);
  }

  /**
   * Get recent integration flows
   */
  getRecentIntegrationFlows(limit: number = 10): IntegrationFlow[] {
    return this.integrationFlows.slice(-limit);
  }

  /**
   * Get recent message routing flows
   */
  getRecentMessageRoutingFlows(limit: number = 10): MessageRoutingFlow[] {
    return this.messageRoutingFlows.slice(-limit);
  }

  /**
   * Get recent errors
   */
  getRecentErrors(limit: number = 10): DatabaseError[] {
    return this.errorLogs.slice(-limit);
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary(): Record<string, { avgDuration: number; successRate: number; count: number }> {
    const summary: Record<string, { avgDuration: number; successRate: number; count: number }> = {};

    this.performanceMetrics.forEach((metrics, operation) => {
      summary[operation] = {
        avgDuration: metrics.totalDuration / metrics.count,
        successRate: metrics.successCount / metrics.count,
        count: metrics.count
      };
    });

    return summary;
  }

  /**
   * Clear old logs to prevent memory issues
   */
  cleanup(): void {
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    const cutoff = new Date(Date.now() - maxAge);

    this.operationLogs = this.operationLogs.filter(log => log.timestamp >= cutoff);
    this.profileLogs = this.profileLogs.filter(log => log.timestamp >= cutoff);
    this.memoryLogs = this.memoryLogs.filter(log => log.timestamp >= cutoff);
    this.vectorLogs = this.vectorLogs.filter(log => log.timestamp >= cutoff);
    this.integrationFlows = this.integrationFlows.filter(flow => flow.timestamp >= cutoff);
    this.messageRoutingFlows = this.messageRoutingFlows.filter(flow => flow.timestamp >= cutoff);
    this.errorLogs = this.errorLogs.filter(error => error.timestamp >= cutoff);

    console.log(`🧹 [DB-Logger] Cleaned up logs older than 24 hours`);
  }
}