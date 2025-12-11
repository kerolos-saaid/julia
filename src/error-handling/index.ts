/**
 * Error Handling System - Main Export
 * Comprehensive error handling for Discord API, AI models, and database failures
 */

// Main error handler
export { ComprehensiveErrorHandler, globalErrorHandler } from './error-handler.js';

// Specialized error handlers
export { 
  EnhancedDiscordErrorHandler, 
  DiscordOperationWrapper,
  globalDiscordErrorHandler,
  globalDiscordWrapper 
} from './discord-error-handler.js';

export { 
  ResilientAIErrorHandler, 
  GeminiErrorHandler,
  globalAIErrorHandler 
} from './ai-error-handler.js';

export { 
  SupabaseDatabaseErrorHandler, 
  DatabaseOperationWrapper,
  globalDatabaseErrorHandler,
  globalDatabaseWrapper 
} from './database-error-handler.js';

// Core components
export { 
  ExponentialBackoffRetryManager, 
  RetryConfigs 
} from './retry-manager.js';

export { 
  ServiceCircuitBreaker, 
  CircuitBreakerManager,
  globalCircuitBreakerManager 
} from './circuit-breaker.js';

export { 
  DatabaseConnectionPool, 
  globalConnectionPool 
} from './connection-pool.js';

// Interfaces and types
export type {
  ErrorContext,
  RetryConfig,
  CircuitBreakerConfig,
  ErrorResponse,
  FallbackResponse,
  DiscordError,
  AIModelError,
  DatabaseError,
  DiscordErrorHandler,
  AIErrorHandler,
  DatabaseErrorHandler,
  CircuitBreaker,
  ConnectionPool,
  RetryManager,
  ErrorHandler,
  ErrorMetrics,
  ErrorClassification
} from './interfaces.js';

export type {
  PoolConfig,
  PooledConnection
} from './connection-pool.js';

export { 
  ErrorSeverity, 
  ErrorCategory 
} from './interfaces.js';

// Import types
import type { ErrorContext } from './interfaces.js';

// Utility functions for easy integration
export class ErrorHandlingUtils {
  /**
   * Create error context for operations
   */
  static createContext(
    operation: string,
    userId?: string,
    channelId?: string,
    messageId?: string,
    metadata?: Record<string, any>
  ): ErrorContext {
    return {
      operation,
      timestamp: new Date(),
      userId,
      channelId,
      messageId,
      metadata
    };
  }

  /**
   * Execute operation with comprehensive error handling
   */
  static async executeWithErrorHandling<T>(
    operation: () => Promise<T>,
    context: ErrorContext,
    fallback?: () => Promise<T>
  ): Promise<T> {
    try {
      const { globalErrorHandler } = await import('./error-handler.js');
      return await globalErrorHandler.circuitBreaker.execute(operation, context);
    } catch (error) {
      const { globalErrorHandler } = await import('./error-handler.js');
      const errorResponse = await globalErrorHandler.handleError(error as Error, context);
      
      if (errorResponse.fallbackAction) {
        await errorResponse.fallbackAction();
      }
      
      if (fallback && !errorResponse.shouldRetry) {
        return await fallback();
      }
      
      throw error;
    }
  }

  /**
   * Execute Discord operation with error handling
   */
  static async executeDiscordOperation<T>(
    operation: () => Promise<T>,
    context: ErrorContext,
    fallback?: () => Promise<T>
  ): Promise<T> {
    const { globalDiscordWrapper } = await import('./discord-error-handler.js');
    return globalDiscordWrapper.sendMessage(
      operation,
      context,
      fallback ? 'Operation failed, using fallback' : undefined
    );
  }

  /**
   * Execute AI operation with error handling
   */
  static async executeAIOperation<T>(
    operation: () => Promise<T>,
    context: ErrorContext
  ): Promise<T> {
    const { globalAIErrorHandler } = await import('./ai-error-handler.js');
    return globalAIErrorHandler.executeWithProtection(
      operation,
      context,
      'ai-operation'
    );
  }

  /**
   * Execute database operation with error handling
   */
  static async executeDatabaseOperation<T>(
    operation: (client: any) => Promise<T>,
    context: ErrorContext,
    fallback?: () => Promise<T>
  ): Promise<T> {
    const { globalDatabaseWrapper } = await import('./database-error-handler.js');
    return globalDatabaseWrapper.executeQuery(
      operation,
      context,
      fallback
    );
  }

  /**
   * Get system health status
   */
  static async getSystemHealth() {
    const { globalErrorHandler } = await import('./error-handler.js');
    return globalErrorHandler.getSystemHealth();
  }

  /**
   * Get error metrics
   */
  static async getErrorMetrics() {
    const { globalErrorHandler } = await import('./error-handler.js');
    return globalErrorHandler.getErrorMetrics();
  }
}

// Default export for convenience - using lazy initialization to avoid circular imports
export default {
  async getErrorHandler() { 
    const { globalErrorHandler } = await import('./error-handler.js');
    return globalErrorHandler; 
  },
  async getDiscordHandler() { 
    const { globalDiscordErrorHandler } = await import('./discord-error-handler.js');
    return globalDiscordErrorHandler; 
  },
  async getAIHandler() { 
    const { globalAIErrorHandler } = await import('./ai-error-handler.js');
    return globalAIErrorHandler; 
  },
  async getDatabaseHandler() { 
    const { globalDatabaseErrorHandler } = await import('./database-error-handler.js');
    return globalDatabaseErrorHandler; 
  },
  Utils: ErrorHandlingUtils
};