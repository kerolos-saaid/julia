/**
 * Enhanced Discord Error Handler Implementation
 * Comprehensive error handling for Discord API failures with retry mechanisms
 */

import { DiscordErrorHandler, DiscordError, ErrorContext, ErrorResponse } from './interfaces.js';
import { ExponentialBackoffRetryManager, RetryConfigs } from './retry-manager.js';
import { globalCircuitBreakerManager } from './circuit-breaker.js';

export class EnhancedDiscordErrorHandler implements DiscordErrorHandler {
  private retryManager = new ExponentialBackoffRetryManager();
  private circuitBreakerManager = globalCircuitBreakerManager;
  private rateLimitTracker: Map<string, { resetTime: Date; remaining: number }> = new Map();

  /**
   * Handle Discord API rate limit errors
   */
  async handleRateLimit(error: DiscordError, context: ErrorContext): Promise<ErrorResponse> {
    console.warn(`⚠️ Discord API rate limit hit for ${context.operation}:`, error.message);
    
    // Extract retry after time from Discord error
    const retryAfter = error.retryAfter || this.extractRetryAfter(error) || 1000;
    
    // Track rate limit for this endpoint
    this.trackRateLimit(context.operation, retryAfter);
    
    return {
      shouldRetry: true,
      delay: retryAfter,
      userMessage: 'Discord is being slow, give me a moment... 🐌',
      fallbackAction: async () => {
        console.log(`🕐 Waiting ${retryAfter}ms for Discord rate limit reset`);
      }
    };
  }

  /**
   * Handle Discord network errors
   */
  async handleNetworkError(error: DiscordError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`🌐 Discord network error for ${context.operation}:`, error.message);
    
    // Network errors are retryable with exponential backoff
    const baseDelay = 2000; // 2 seconds
    const maxRetries = 3;
    
    return {
      shouldRetry: true,
      delay: baseDelay,
      fallbackAction: async () => {
        console.log('🔄 Attempting to reconnect to Discord...');
      },
      userMessage: 'connection issues with Discord, trying again...'
    };
  }

  /**
   * Handle Discord permission errors
   */
  async handlePermissionError(error: DiscordError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`🚫 Discord permission error for ${context.operation}:`, error.message);
    
    // Permission errors are not retryable
    return {
      shouldRetry: false,
      userMessage: 'I don\'t have permission to do that... 😅',
      fallbackAction: async () => {
        console.log('🔧 Logging permission issue for admin review');
        // Could implement permission issue logging here
      }
    };
  }

  /**
   * Handle general Discord API errors
   */
  async handleDiscordError(error: DiscordError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`❌ Discord error for ${context.operation}:`, error);
    
    // Route to specific handlers based on error type
    if (this.isRateLimitError(error)) {
      return this.handleRateLimit(error, context);
    }
    
    if (this.isNetworkError(error)) {
      return this.handleNetworkError(error, context);
    }
    
    if (this.isPermissionError(error)) {
      return this.handlePermissionError(error, context);
    }
    
    if (this.isServerError(error)) {
      return this.handleServerError(error, context);
    }
    
    if (this.isClientError(error)) {
      return this.handleClientError(error, context);
    }
    
    // Default handling for unknown Discord errors
    return {
      shouldRetry: false,
      fallbackAction: async () => {
        console.log('🔄 Attempting generic Discord error recovery...');
      },
      userMessage: 'something went wrong with Discord... 🤷‍♀️'
    };
  }

  /**
   * Handle Discord server errors (5xx)
   */
  private async handleServerError(error: DiscordError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`🔥 Discord server error for ${context.operation}:`, error.message);
    
    return {
      shouldRetry: true,
      delay: 5000, // 5 second delay for server errors
      fallbackAction: async () => {
        console.log('🔄 Discord servers are having issues, retrying...');
      },
      userMessage: 'Discord servers are acting up, one sec...'
    };
  }

  /**
   * Handle Discord client errors (4xx)
   */
  private async handleClientError(error: DiscordError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`❌ Discord client error for ${context.operation}:`, error.message);
    
    // Most client errors are not retryable
    return {
      shouldRetry: false,
      fallbackAction: async () => {
        console.log('🔧 Logging client error for debugging');
      },
      userMessage: 'oops, I made a mistake somewhere... 😅'
    };
  }

  /**
   * Execute Discord operation with full error handling protection
   */
  async executeWithProtection<T>(
    operation: () => Promise<T>,
    context: ErrorContext,
    serviceName: string = 'discord-api'
  ): Promise<T> {
    // Check if we're currently rate limited for this operation
    if (this.isCurrentlyRateLimited(context.operation)) {
      const rateLimitInfo = this.rateLimitTracker.get(context.operation);
      const waitTime = rateLimitInfo!.resetTime.getTime() - Date.now();
      
      if (waitTime > 0) {
        console.log(`⏳ Waiting ${waitTime}ms for rate limit reset on ${context.operation}`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }

    return this.retryManager.executeWithRetry(
      async () => {
        return this.circuitBreakerManager.executeWithCircuitBreaker(
          serviceName,
          operation,
          context
        );
      },
      RetryConfigs.DISCORD_API_OPERATION,
      context
    );
  }

  /**
   * Execute Discord operation with graceful degradation
   */
  async executeWithGracefulDegradation<T>(
    primaryOperation: () => Promise<T>,
    fallbackOperation: () => Promise<T>,
    context: ErrorContext
  ): Promise<T> {
    try {
      return await this.executeWithProtection(primaryOperation, context);
    } catch (error) {
      console.warn(`⚠️ Primary Discord operation failed for ${context.operation}, using fallback`);
      
      const discordError = error as DiscordError;
      const errorResponse = await this.handleDiscordError(discordError, context);
      
      if (!errorResponse.shouldRetry) {
        try {
          return await fallbackOperation();
        } catch (fallbackError) {
          console.error(`❌ Fallback operation also failed for ${context.operation}:`, fallbackError);
          throw error; // Throw original error
        }
      }
      
      throw error;
    }
  }

  /**
   * Track rate limit information
   */
  private trackRateLimit(operation: string, retryAfter: number): void {
    const resetTime = new Date(Date.now() + retryAfter);
    this.rateLimitTracker.set(operation, {
      resetTime,
      remaining: 0
    });
    
    // Clean up expired rate limits
    setTimeout(() => {
      this.rateLimitTracker.delete(operation);
    }, retryAfter + 1000); // Add 1 second buffer
  }

  /**
   * Check if currently rate limited for an operation
   */
  private isCurrentlyRateLimited(operation: string): boolean {
    const rateLimitInfo = this.rateLimitTracker.get(operation);
    if (!rateLimitInfo) return false;
    
    return new Date() < rateLimitInfo.resetTime;
  }

  /**
   * Extract retry-after time from error
   */
  private extractRetryAfter(error: DiscordError): number | null {
    // Try to extract from error message
    const retryAfterMatch = error.message.match(/retry after (\d+)/i);
    if (retryAfterMatch && retryAfterMatch[1]) {
      return parseInt(retryAfterMatch[1]) * 1000; // Convert to milliseconds
    }
    
    return null;
  }

  // Error type detection methods
  private isRateLimitError(error: DiscordError): boolean {
    return error.code === 429 || 
           error.status === 429 ||
           error.message.toLowerCase().includes('rate limit');
  }

  private isNetworkError(error: DiscordError): boolean {
    const networkCodes = ['ENOTFOUND', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'ENETUNREACH'];
    return networkCodes.some(code => error.message.includes(code)) ||
           error.code === 'NETWORK_ERROR';
  }

  private isPermissionError(error: DiscordError): boolean {
    return error.code === 50013 || // Missing Permissions
           error.code === 50001 || // Missing Access
           error.code === 50014 || // Only for OAuth2 applications
           error.status === 403 ||
           error.message.toLowerCase().includes('permission');
  }

  private isServerError(error: DiscordError): boolean {
    return (error.status && error.status >= 500 && error.status < 600) ||
           error.code === 'INTERNAL_SERVER_ERROR';
  }

  private isClientError(error: DiscordError): boolean {
    return (error.status && error.status >= 400 && error.status < 500 && error.status !== 429) ||
           error.code === 'BAD_REQUEST';
  }

  /**
   * Get Discord API health status
   */
  getHealthStatus(): {
    isHealthy: boolean;
    rateLimits: Array<{ operation: string; resetTime: Date; remaining: number }>;
    circuitBreaker: any;
  } {
    const rateLimits = Array.from(this.rateLimitTracker.entries()).map(([operation, info]) => ({
      operation,
      resetTime: info.resetTime,
      remaining: info.remaining
    }));

    const circuitStats = this.circuitBreakerManager.getAllStatistics();
    const discordCircuitBreaker = circuitStats['discord-api'];

    return {
      isHealthy: !discordCircuitBreaker || discordCircuitBreaker.state === 'CLOSED',
      rateLimits,
      circuitBreaker: discordCircuitBreaker
    };
  }

  /**
   * Clear all rate limit tracking (for testing or manual reset)
   */
  clearRateLimits(): void {
    this.rateLimitTracker.clear();
    console.log('🧹 Cleared all Discord rate limit tracking');
  }
}

/**
 * Discord operation wrapper with comprehensive error handling
 */
export class DiscordOperationWrapper {
  private errorHandler = new EnhancedDiscordErrorHandler();

  /**
   * Send message with error handling
   */
  async sendMessage(
    sendFn: () => Promise<any>,
    context: ErrorContext,
    fallbackMessage?: string
  ): Promise<any> {
    const fallbackFn = fallbackMessage ? 
      async () => {
        console.log(`Using fallback message: ${fallbackMessage}`);
        // Could implement a simpler message sending mechanism
        return { content: fallbackMessage };
      } : 
      async () => {
        console.log('No fallback available for message sending');
        throw new Error('Message sending failed and no fallback available');
      };

    return this.errorHandler.executeWithGracefulDegradation(
      sendFn,
      fallbackFn,
      context
    );
  }

  /**
   * Add reaction with error handling
   */
  async addReaction(
    reactionFn: () => Promise<any>,
    context: ErrorContext
  ): Promise<any> {
    return this.errorHandler.executeWithProtection(
      reactionFn,
      context,
      'discord-reactions'
    );
  }

  /**
   * Send DM with error handling
   */
  async sendDM(
    dmFn: () => Promise<any>,
    context: ErrorContext,
    fallbackMessage?: string
  ): Promise<any> {
    const fallbackFn = fallbackMessage ?
      async () => {
        console.log(`DM failed, using fallback: ${fallbackMessage}`);
        return { content: fallbackMessage };
      } :
      async () => {
        console.log('DM failed and no fallback available');
        throw new Error('DM sending failed and no fallback available');
      };

    return this.errorHandler.executeWithGracefulDegradation(
      dmFn,
      fallbackFn,
      context
    );
  }

  /**
   * Get error handler instance
   */
  getErrorHandler(): EnhancedDiscordErrorHandler {
    return this.errorHandler;
  }
}

// Global Discord error handler and wrapper instances
export const globalDiscordErrorHandler = new EnhancedDiscordErrorHandler();
export const globalDiscordWrapper = new DiscordOperationWrapper();