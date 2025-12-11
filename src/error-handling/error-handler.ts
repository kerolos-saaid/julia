/**
 * Main Error Handler Implementation
 * Orchestrates all error handling systems with comprehensive metrics and logging
 */

import { 
  ErrorHandler, 
  ErrorContext, 
  ErrorResponse, 
  ErrorMetrics, 
  ErrorSeverity, 
  ErrorCategory, 
  ErrorClassification,
  DiscordError,
  AIModelError,
  DatabaseError
} from './interfaces.js';

import { EnhancedDiscordErrorHandler } from './discord-error-handler.js';
import { ResilientAIErrorHandler } from './ai-error-handler.js';
import { SupabaseDatabaseErrorHandler } from './database-error-handler.js';
import { ServiceCircuitBreaker, globalCircuitBreakerManager } from './circuit-breaker.js';
import { ExponentialBackoffRetryManager } from './retry-manager.js';

export class ComprehensiveErrorHandler implements ErrorHandler {
  public discord: EnhancedDiscordErrorHandler;
  public ai: ResilientAIErrorHandler;
  public database: SupabaseDatabaseErrorHandler;
  public circuitBreaker: ServiceCircuitBreaker;
  public retryManager: ExponentialBackoffRetryManager;

  private errorMetrics: ErrorMetrics = {
    totalErrors: 0,
    errorsByType: {},
    errorsByOperation: {},
    averageRecoveryTime: 0,
    circuitBreakerTrips: 0,
    retrySuccessRate: 0,
    lastErrorTime: null
  };

  private errorLog: Array<{
    error: Error;
    context: ErrorContext;
    classification: ErrorClassification;
    timestamp: Date;
    resolved: boolean;
    recoveryTime?: number;
  }> = [];

  constructor() {
    this.discord = new EnhancedDiscordErrorHandler();
    this.ai = new ResilientAIErrorHandler();
    this.database = new SupabaseDatabaseErrorHandler();
    this.circuitBreaker = globalCircuitBreakerManager.getCircuitBreaker('main-service');
    this.retryManager = new ExponentialBackoffRetryManager();

    // Start periodic cleanup
    this.startPeriodicCleanup();
  }

  /**
   * Main error handling entry point
   */
  async handleError(error: Error, context: ErrorContext): Promise<ErrorResponse> {
    const startTime = Date.now();
    
    // Classify the error
    const classification = this.classifyError(error);
    
    // Log the error
    this.logError(error, context, classification);
    
    // Update metrics
    this.updateMetrics(error, context, classification);
    
    let response: ErrorResponse;
    
    try {
      // Route to appropriate handler based on error type
      if (this.isDiscordError(error)) {
        response = await this.discord.handleDiscordError(error as DiscordError, context);
      } else if (this.isAIError(error)) {
        response = await this.ai.handleAIError(error as AIModelError, context);
      } else if (this.isDatabaseError(error)) {
        response = await this.database.handleDatabaseError(error as DatabaseError, context);
      } else {
        response = await this.handleGenericError(error, context, classification);
      }
      
      // Calculate recovery time
      const recoveryTime = Date.now() - startTime;
      this.updateRecoveryMetrics(recoveryTime, true);
      
      return response;
    } catch (handlingError) {
      console.error('❌ Error handler itself failed:', handlingError);
      
      const recoveryTime = Date.now() - startTime;
      this.updateRecoveryMetrics(recoveryTime, false);
      
      // Return a safe fallback response
      return {
        shouldRetry: false,
        userMessage: 'something went really wrong... 😵',
        fallbackAction: async () => {
          console.log('🆘 Using emergency fallback due to error handler failure');
        }
      };
    }
  }

  /**
   * Handle generic errors that don't fit specific categories
   */
  private async handleGenericError(
    error: Error, 
    context: ErrorContext, 
    classification: ErrorClassification
  ): Promise<ErrorResponse> {
    console.error(`❓ Generic error for ${context.operation}:`, error);
    
    return {
      shouldRetry: classification.isRetryable,
      delay: classification.isRetryable ? 2000 : undefined,
      userMessage: classification.requiresUserNotification ? 
        'ran into an unexpected issue... 🤔' : undefined,
      fallbackAction: async () => {
        console.log('🔄 Attempting generic error recovery...');
      }
    };
  }

  /**
   * Log error with context and classification
   */
  logError(error: Error, context: ErrorContext, classification?: ErrorClassification): void {
    const logEntry = {
      error,
      context,
      classification: classification || this.classifyError(error),
      timestamp: new Date(),
      resolved: false
    };
    
    this.errorLog.push(logEntry);
    
    // Keep only last 1000 errors to prevent memory issues
    if (this.errorLog.length > 1000) {
      this.errorLog.shift();
    }
    
    // Log to console with appropriate level
    const logLevel = this.getLogLevel(logEntry.classification.severity);
    const message = `[${logLevel.toUpperCase()}] ${context.operation}: ${error.message}`;
    
    switch (logLevel) {
      case 'error':
        console.error(message, { error, context, classification: logEntry.classification });
        break;
      case 'warn':
        console.warn(message, { error, context, classification: logEntry.classification });
        break;
      case 'info':
        console.info(message, { error, context, classification: logEntry.classification });
        break;
      default:
        console.log(message, { error, context, classification: logEntry.classification });
    }
  }

  /**
   * Get current error metrics
   */
  getErrorMetrics(): ErrorMetrics {
    return { ...this.errorMetrics };
  }

  /**
   * Classify error by severity, category, and retryability
   */
  private classifyError(error: Error): ErrorClassification {
    // Default classification
    let classification: ErrorClassification = {
      severity: ErrorSeverity.MEDIUM,
      category: ErrorCategory.UNKNOWN,
      isRetryable: false,
      requiresUserNotification: true
    };

    const errorMessage = error.message.toLowerCase();
    
    // Classify by error patterns
    if (this.isNetworkError(error)) {
      classification = {
        severity: ErrorSeverity.MEDIUM,
        category: ErrorCategory.NETWORK,
        isRetryable: true,
        requiresUserNotification: true
      };
    } else if (this.isRateLimitError(error)) {
      classification = {
        severity: ErrorSeverity.LOW,
        category: ErrorCategory.RATE_LIMIT,
        isRetryable: true,
        requiresUserNotification: false
      };
    } else if (this.isPermissionError(error)) {
      classification = {
        severity: ErrorSeverity.HIGH,
        category: ErrorCategory.PERMISSION,
        isRetryable: false,
        requiresUserNotification: true
      };
    } else if (this.isValidationError(error)) {
      classification = {
        severity: ErrorSeverity.LOW,
        category: ErrorCategory.VALIDATION,
        isRetryable: false,
        requiresUserNotification: false
      };
    } else if (this.isTimeoutError(error)) {
      classification = {
        severity: ErrorSeverity.MEDIUM,
        category: ErrorCategory.TIMEOUT,
        isRetryable: true,
        requiresUserNotification: true
      };
    } else if (this.isUnavailableError(error)) {
      classification = {
        severity: ErrorSeverity.HIGH,
        category: ErrorCategory.UNAVAILABLE,
        isRetryable: true,
        requiresUserNotification: true
      };
    }

    // Adjust severity based on context
    if (errorMessage.includes('critical') || errorMessage.includes('fatal')) {
      classification.severity = ErrorSeverity.CRITICAL;
    }

    return classification;
  }

  /**
   * Update error metrics
   */
  private updateMetrics(error: Error, context: ErrorContext, classification: ErrorClassification): void {
    this.errorMetrics.totalErrors++;
    this.errorMetrics.lastErrorTime = new Date();
    
    // Update error counts by type
    const errorType = error.constructor.name;
    this.errorMetrics.errorsByType[errorType] = (this.errorMetrics.errorsByType[errorType] || 0) + 1;
    
    // Update error counts by operation
    this.errorMetrics.errorsByOperation[context.operation] = 
      (this.errorMetrics.errorsByOperation[context.operation] || 0) + 1;
  }

  /**
   * Update recovery time metrics
   */
  private updateRecoveryMetrics(recoveryTime: number, successful: boolean): void {
    // Update average recovery time (simple moving average)
    const currentAverage = this.errorMetrics.averageRecoveryTime;
    const totalRecoveries = this.errorLog.filter(entry => entry.resolved).length;
    
    this.errorMetrics.averageRecoveryTime = 
      (currentAverage * totalRecoveries + recoveryTime) / (totalRecoveries + 1);
  }

  /**
   * Get log level for severity
   */
  private getLogLevel(severity: ErrorSeverity): string {
    switch (severity) {
      case ErrorSeverity.CRITICAL:
        return 'error';
      case ErrorSeverity.HIGH:
        return 'error';
      case ErrorSeverity.MEDIUM:
        return 'warn';
      case ErrorSeverity.LOW:
        return 'info';
      default:
        return 'log';
    }
  }

  // Error type detection methods
  private isDiscordError(error: Error): boolean {
    return error.message.includes('Discord') ||
           error.message.includes('discord') ||
           'code' in error ||
           'status' in error;
  }

  private isAIError(error: Error): boolean {
    return error.message.includes('AI') ||
           error.message.includes('model') ||
           error.message.includes('Gemini') ||
           error.message.includes('generation');
  }

  private isDatabaseError(error: Error): boolean {
    return error.message.includes('database') ||
           error.message.includes('Supabase') ||
           error.message.includes('PostgreSQL') ||
           error.message.includes('connection') ||
           'code' in error && typeof (error as any).code === 'string';
  }

  private isNetworkError(error: Error): boolean {
    const networkIndicators = ['ENOTFOUND', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'ENETUNREACH', 'network'];
    return networkIndicators.some(indicator => error.message.includes(indicator));
  }

  private isRateLimitError(error: Error): boolean {
    const rateLimitIndicators = ['rate limit', '429', 'too many requests', 'quota exceeded'];
    return rateLimitIndicators.some(indicator => 
      error.message.toLowerCase().includes(indicator)
    );
  }

  private isPermissionError(error: Error): boolean {
    const permissionIndicators = ['permission', 'unauthorized', '401', '403', 'forbidden'];
    return permissionIndicators.some(indicator => 
      error.message.toLowerCase().includes(indicator)
    );
  }

  private isValidationError(error: Error): boolean {
    const validationIndicators = ['validation', 'invalid', 'bad request', '400'];
    return validationIndicators.some(indicator => 
      error.message.toLowerCase().includes(indicator)
    );
  }

  private isTimeoutError(error: Error): boolean {
    const timeoutIndicators = ['timeout', 'timed out'];
    return timeoutIndicators.some(indicator => 
      error.message.toLowerCase().includes(indicator)
    );
  }

  private isUnavailableError(error: Error): boolean {
    const unavailableIndicators = ['unavailable', '503', 'service temporarily'];
    return unavailableIndicators.some(indicator => 
      error.message.toLowerCase().includes(indicator)
    );
  }

  /**
   * Start periodic cleanup of old error logs
   */
  private startPeriodicCleanup(): void {
    setInterval(() => {
      const oneHourAgo = new Date(Date.now() - 3600000); // 1 hour ago
      
      // Remove old error logs
      this.errorLog = this.errorLog.filter(entry => entry.timestamp > oneHourAgo);
      
      // Reset metrics if no recent errors
      if (this.errorLog.length === 0) {
        this.errorMetrics = {
          totalErrors: 0,
          errorsByType: {},
          errorsByOperation: {},
          averageRecoveryTime: 0,
          circuitBreakerTrips: 0,
          retrySuccessRate: 0,
          lastErrorTime: null
        };
      }
    }, 300000); // Run every 5 minutes
  }

  /**
   * Get comprehensive system health status
   */
  getSystemHealth(): {
    overall: 'healthy' | 'degraded' | 'unhealthy';
    discord: any;
    ai: any;
    database: any;
    circuitBreakers: any;
    recentErrors: number;
    metrics: ErrorMetrics;
  } {
    const recentErrors = this.errorLog.filter(
      entry => entry.timestamp > new Date(Date.now() - 300000) // Last 5 minutes
    ).length;

    const discordHealth = this.discord.getHealthStatus();
    const aiHealth = this.ai.getCircuitBreakerStats();
    const databaseHealth = this.database.getHealthStatus();
    const circuitBreakerHealth = globalCircuitBreakerManager.getHealthStatus();

    let overall: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    
    if (recentErrors > 10 || circuitBreakerHealth.open.length > 0) {
      overall = 'unhealthy';
    } else if (recentErrors > 5 || circuitBreakerHealth.unhealthy.length > 0) {
      overall = 'degraded';
    }

    return {
      overall,
      discord: discordHealth,
      ai: aiHealth,
      database: databaseHealth,
      circuitBreakers: circuitBreakerHealth,
      recentErrors,
      metrics: this.getErrorMetrics()
    };
  }

  /**
   * Export error logs for analysis
   */
  exportErrorLogs(timeframe?: 'hour' | 'day'): typeof this.errorLog {
    if (!timeframe) return [...this.errorLog];
    
    const cutoffTime = timeframe === 'hour' ? 
      new Date(Date.now() - 3600000) : // 1 hour ago
      new Date(Date.now() - 86400000);  // 1 day ago
    
    return this.errorLog.filter(entry => entry.timestamp > cutoffTime);
  }
}

// Global error handler instance
export const globalErrorHandler = new ComprehensiveErrorHandler();