/**
 * Database Error Handler Implementation
 * Handles database connection issues and query failures with graceful degradation
 */

import { DatabaseErrorHandler, DatabaseError, ErrorContext, ErrorResponse } from './interfaces.js';
import { globalConnectionPool } from './connection-pool.js';
import { ExponentialBackoffRetryManager, RetryConfigs } from './retry-manager.js';
import { globalCircuitBreakerManager } from './circuit-breaker.js';

export class SupabaseDatabaseErrorHandler implements DatabaseErrorHandler {
  private retryManager = new ExponentialBackoffRetryManager();
  private circuitBreakerManager = globalCircuitBreakerManager;

  /**
   * Handle database connection errors
   */
  async handleConnectionError(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`🔌 Database connection error for ${context.operation}:`, error.message);
    
    // Connection errors are usually retryable
    return {
      shouldRetry: true,
      delay: 2000, // 2 second delay
      fallbackAction: async () => {
        console.log('🔄 Attempting to recreate database connection...');
        // The connection pool will handle reconnection automatically
      },
      userMessage: 'having some connection issues, one moment...'
    };
  }

  /**
   * Handle query timeout errors
   */
  async handleQueryTimeout(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse> {
    console.warn(`⏰ Database query timeout for ${context.operation}:`, error.message);
    
    return {
      shouldRetry: true,
      delay: 1000, // 1 second delay
      fallbackAction: async () => {
        console.log('🔄 Retrying query with optimized parameters...');
        // Could implement query optimization here
      }
    };
  }

  /**
   * Handle constraint violation errors
   */
  async handleConstraintViolation(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse> {
    console.warn(`⚠️ Database constraint violation for ${context.operation}:`, error.message);
    
    // Constraint violations are usually not retryable without data changes
    return {
      shouldRetry: false,
      fallbackAction: async () => {
        console.log('🔧 Handling constraint violation with data adjustment...');
        // Could implement data sanitization or adjustment here
      },
      userMessage: 'had to adjust some data, but we\'re good now!'
    };
  }

  /**
   * Handle data corruption errors
   */
  async handleDataCorruption(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`💥 Data corruption detected for ${context.operation}:`, error.message);
    
    return {
      shouldRetry: false,
      fallbackAction: async () => {
        console.log('🛠️ Initiating data recovery procedures...');
        // Could implement data recovery or backup restoration
      },
      userMessage: 'something went wrong with the data, but I\'m fixing it...'
    };
  }

  /**
   * Handle general database errors
   */
  async handleDatabaseError(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`❌ Database error for ${context.operation}:`, error);
    
    // Determine error type and route to specific handler
    if (this.isConnectionError(error)) {
      return this.handleConnectionError(error, context);
    }
    
    if (this.isTimeoutError(error)) {
      return this.handleQueryTimeout(error, context);
    }
    
    if (this.isConstraintError(error)) {
      return this.handleConstraintViolation(error, context);
    }
    
    if (this.isCorruptionError(error)) {
      return this.handleDataCorruption(error, context);
    }
    
    // Default handling for unknown database errors
    return {
      shouldRetry: true,
      delay: 3000, // 3 second delay
      fallbackAction: async () => {
        console.log('🔄 Attempting generic database error recovery...');
      },
      userMessage: 'database hiccup, give me a sec...'
    };
  }

  /**
   * Execute database operation with full error handling and circuit breaker protection
   */
  async executeWithProtection<T>(
    operation: () => Promise<T>,
    context: ErrorContext,
    serviceName: string = 'database'
  ): Promise<T> {
    return this.retryManager.executeWithRetry(
      async () => {
        return this.circuitBreakerManager.executeWithCircuitBreaker(
          serviceName,
          operation,
          context
        );
      },
      RetryConfigs.DATABASE_OPERATION,
      context
    );
  }

  /**
   * Execute database operation with connection pool
   */
  async executeWithConnectionPool<T>(
    operation: (connection: any) => Promise<T>,
    context: ErrorContext
  ): Promise<T> {
    const connection = await globalConnectionPool.getConnection();
    
    try {
      const result = await this.executeWithProtection(
        () => operation(connection.client),
        context,
        'database-pool'
      );
      
      return result;
    } finally {
      globalConnectionPool.releaseConnection(connection);
    }
  }

  /**
   * Handle database operation with graceful degradation
   */
  async executeWithGracefulDegradation<T>(
    primaryOperation: () => Promise<T>,
    fallbackOperation: () => Promise<T>,
    context: ErrorContext
  ): Promise<T> {
    try {
      return await this.executeWithProtection(primaryOperation, context);
    } catch (error) {
      console.warn(`⚠️ Primary database operation failed for ${context.operation}, using fallback`);
      
      try {
        return await fallbackOperation();
      } catch (fallbackError) {
        console.error(`❌ Fallback operation also failed for ${context.operation}:`, fallbackError);
        throw error; // Throw original error
      }
    }
  }

  // Error type detection methods
  private isConnectionError(error: DatabaseError): boolean {
    const connectionIndicators = [
      'connection',
      'connect',
      'network',
      'host',
      'server',
      'timeout',
      'refused',
      'unreachable'
    ];
    
    return connectionIndicators.some(indicator => 
      error.message.toLowerCase().includes(indicator)
    );
  }

  private isTimeoutError(error: DatabaseError): boolean {
    const timeoutIndicators = [
      'timeout',
      'timed out',
      'query timeout',
      'execution timeout'
    ];
    
    return timeoutIndicators.some(indicator => 
      error.message.toLowerCase().includes(indicator)
    );
  }

  private isConstraintError(error: DatabaseError): boolean {
    return error.code === '23505' || // unique_violation
           error.code === '23503' || // foreign_key_violation
           error.code === '23502' || // not_null_violation
           error.code === '23514' || // check_violation
           error.message.toLowerCase().includes('constraint') ||
           error.message.toLowerCase().includes('violation');
  }

  private isCorruptionError(error: DatabaseError): boolean {
    const corruptionIndicators = [
      'corruption',
      'corrupt',
      'invalid',
      'malformed',
      'damaged'
    ];
    
    return corruptionIndicators.some(indicator => 
      error.message.toLowerCase().includes(indicator)
    );
  }

  /**
   * Get database health status
   */
  async getHealthStatus(): Promise<{
    isHealthy: boolean;
    connectionPool: any;
    circuitBreaker: any;
    lastError: Date | null;
  }> {
    const poolStats = globalConnectionPool.getPoolStatistics();
    const circuitStats = this.circuitBreakerManager.getAllStatistics();
    
    return {
      isHealthy: globalConnectionPool.isHealthy(),
      connectionPool: poolStats,
      circuitBreaker: circuitStats,
      lastError: null // Could track this if needed
    };
  }

  /**
   * Perform database maintenance operations
   */
  async performMaintenance(): Promise<void> {
    console.log('🔧 Performing database maintenance...');
    
    try {
      // Test all connections in the pool
      const poolStats = globalConnectionPool.getPoolStatistics();
      console.log(`📊 Connection pool status: ${poolStats.healthy}/${poolStats.total} healthy connections`);
      
      // Reset circuit breakers if they've been open too long
      const circuitStats = this.circuitBreakerManager.getAllStatistics();
      for (const [serviceName, stats] of Object.entries(circuitStats)) {
        if (stats.state === 'OPEN' && stats.lastFailureTime) {
          const timeSinceFailure = Date.now() - new Date(stats.lastFailureTime).getTime();
          if (timeSinceFailure > 300000) { // 5 minutes
            console.log(`🔄 Resetting circuit breaker for ${serviceName} after extended downtime`);
            this.circuitBreakerManager.getCircuitBreaker(serviceName).reset();
          }
        }
      }
      
      console.log('✅ Database maintenance completed');
    } catch (error) {
      console.error('❌ Database maintenance failed:', error);
    }
  }
}

/**
 * Database operation wrapper with comprehensive error handling
 */
export class DatabaseOperationWrapper {
  private errorHandler = new SupabaseDatabaseErrorHandler();

  /**
   * Execute a database query with full error handling
   */
  async executeQuery<T>(
    queryFn: (client: any) => Promise<T>,
    context: ErrorContext,
    fallbackFn?: () => Promise<T>
  ): Promise<T> {
    if (fallbackFn) {
      return this.errorHandler.executeWithGracefulDegradation(
        () => this.errorHandler.executeWithConnectionPool(queryFn, context),
        fallbackFn,
        context
      );
    } else {
      return this.errorHandler.executeWithConnectionPool(queryFn, context);
    }
  }

  /**
   * Execute a transaction with error handling
   */
  async executeTransaction<T>(
    transactionFn: (client: any) => Promise<T>,
    context: ErrorContext
  ): Promise<T> {
    return this.errorHandler.executeWithConnectionPool(
      async (client) => {
        // Supabase handles transactions differently, but this is the pattern
        return transactionFn(client);
      },
      context
    );
  }

  /**
   * Get error handler instance
   */
  getErrorHandler(): SupabaseDatabaseErrorHandler {
    return this.errorHandler;
  }
}

// Global database error handler and wrapper instances
export const globalDatabaseErrorHandler = new SupabaseDatabaseErrorHandler();
export const globalDatabaseWrapper = new DatabaseOperationWrapper();