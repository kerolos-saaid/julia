/**
 * AI Error Handler Implementation
 * Handles AI model failures with fallback response mechanisms
 */

import { AIErrorHandler, AIModelError, ErrorContext, ErrorResponse, FallbackResponse } from './interfaces.js';
import { ExponentialBackoffRetryManager, RetryConfigs } from './retry-manager.js';
import { globalCircuitBreakerManager } from './circuit-breaker.js';

export class GeminiErrorHandler implements AIErrorHandler {
  private retryManager = new ExponentialBackoffRetryManager();
  private fallbackResponses: Map<string, FallbackResponse[]> = new Map();
  private lastSuccessfulResponses: Map<string, string[]> = new Map();

  constructor() {
    this.initializeFallbackResponses();
  }

  /**
   * Handle AI model rate limit errors
   */
  async handleRateLimit(error: AIModelError, context: ErrorContext): Promise<ErrorResponse> {
    console.warn(`⚠️ AI model rate limit hit for ${context.operation}:`, error.message);
    
    // Extract retry-after time if available
    const retryAfter = error.retryAfter || this.calculateRateLimitDelay(error);
    
    return {
      shouldRetry: true,
      delay: retryAfter,
      userMessage: 'I need a moment to think... give me a sec! 🤔'
    };
  }

  /**
   * Handle AI model timeout errors
   */
  async handleTimeout(error: AIModelError, context: ErrorContext): Promise<ErrorResponse> {
    console.warn(`⏰ AI model timeout for ${context.operation}:`, error.message);
    
    return {
      shouldRetry: true,
      delay: 2000, // 2 second delay
      fallbackAction: async () => {
        const fallback = await this.getFallbackResponse(context);
        console.log(`Using fallback response due to timeout: ${fallback.content.substring(0, 50)}...`);
      }
    };
  }

  /**
   * Handle content policy violations
   */
  async handleContentPolicy(error: AIModelError, context: ErrorContext): Promise<ErrorResponse> {
    console.warn(`🚫 Content policy violation for ${context.operation}:`, error.message);
    
    // Content policy violations are not retryable with the same content
    return {
      shouldRetry: false,
      fallbackAction: async () => {
        const fallback = await this.getFallbackResponse(context);
        console.log(`Using fallback response due to content policy: ${fallback.content.substring(0, 50)}...`);
      },
      userMessage: 'hmm, let me rephrase that... 😅'
    };
  }

  /**
   * Handle model unavailability
   */
  async handleModelUnavailable(error: AIModelError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`❌ AI model unavailable for ${context.operation}:`, error.message);
    
    return {
      shouldRetry: true,
      delay: 5000, // 5 second delay
      fallbackAction: async () => {
        const fallback = await this.getFallbackResponse(context);
        console.log(`Using fallback response due to model unavailability: ${fallback.content.substring(0, 50)}...`);
      },
      userMessage: 'my brain is lagging rn, one sec... 🧠'
    };
  }

  /**
   * Handle API key exhaustion
   */
  async handleAPIKeyExhaustion(error: AIModelError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`🔑 API key exhaustion for ${context.operation}:`, error.message);
    
    // API key exhaustion requires waiting for quota reset
    const resetDelay = this.calculateQuotaResetDelay();
    
    return {
      shouldRetry: true,
      delay: resetDelay,
      fallbackAction: async () => {
        const fallback = await this.getFallbackResponse(context);
        console.log(`Using fallback response due to API key exhaustion: ${fallback.content.substring(0, 50)}...`);
      },
      userMessage: 'give me a minute to recharge... ⚡'
    };
  }

  /**
   * Handle general AI errors
   */
  async handleAIError(error: AIModelError, context: ErrorContext): Promise<ErrorResponse> {
    console.error(`❌ AI error for ${context.operation}:`, error);
    
    // Determine error type and route to specific handler
    if (this.isRateLimitError(error)) {
      return this.handleRateLimit(error, context);
    }
    
    if (this.isTimeoutError(error)) {
      return this.handleTimeout(error, context);
    }
    
    if (this.isContentPolicyError(error)) {
      return this.handleContentPolicy(error, context);
    }
    
    if (this.isModelUnavailableError(error)) {
      return this.handleModelUnavailable(error, context);
    }
    
    if (this.isAPIKeyError(error)) {
      return this.handleAPIKeyExhaustion(error, context);
    }
    
    // Default fallback for unknown errors
    return {
      shouldRetry: false,
      fallbackAction: async () => {
        const fallback = await this.getFallbackResponse(context);
        console.log(`Using fallback response for unknown error: ${fallback.content.substring(0, 50)}...`);
      },
      userMessage: 'something went wrong, but I got you... 💪'
    };
  }

  /**
   * Get fallback response based on context
   */
  async getFallbackResponse(context: ErrorContext): Promise<FallbackResponse> {
    // Try to get cached response first
    const cachedResponse = this.getCachedResponse(context);
    if (cachedResponse) {
      return cachedResponse;
    }
    
    // Get template-based response
    const templateResponse = this.getTemplateResponse(context);
    if (templateResponse) {
      return templateResponse;
    }
    
    // Last resort: simple response
    return this.getSimpleResponse(context);
  }

  /**
   * Initialize fallback response templates
   */
  private initializeFallbackResponses(): void {
    // Mention responses
    this.fallbackResponses.set('mention', [
      { content: 'yo what\'s up? 😎', type: 'template', confidence: 0.7 },
      { content: 'sup bro, wassup?', type: 'template', confidence: 0.7 },
      { content: 'eh da? 🤔', type: 'template', confidence: 0.8 },
      { content: 'aiwa ya basha?', type: 'template', confidence: 0.8 },
      { content: 'ana hena, enta eh?', type: 'template', confidence: 0.8 }
    ]);

    // General conversation responses
    this.fallbackResponses.set('conversation', [
      { content: 'lol true', type: 'template', confidence: 0.6 },
      { content: 'haha yeah', type: 'template', confidence: 0.6 },
      { content: 'fr fr 💯', type: 'template', confidence: 0.7 },
      { content: 'mood tbh', type: 'template', confidence: 0.7 },
      { content: 'oof', type: 'template', confidence: 0.5 }
    ]);

    // Image responses
    this.fallbackResponses.set('image', [
      { content: 'nice pic! 📸', type: 'template', confidence: 0.6 },
      { content: 'looks good ngl', type: 'template', confidence: 0.6 },
      { content: 'aesthetic ✨', type: 'template', confidence: 0.7 },
      { content: 'cool shot', type: 'template', confidence: 0.6 }
    ]);

    // DM responses
    this.fallbackResponses.set('dm', [
      { content: 'hey there 😏', type: 'template', confidence: 0.8 },
      { content: 'wassup cutie', type: 'template', confidence: 0.8 },
      { content: 'heyy 💕', type: 'template', confidence: 0.8 }
    ]);

    // Error responses
    this.fallbackResponses.set('error', [
      { content: 'my brain glitched for a sec lol', type: 'template', confidence: 0.9 },
      { content: 'sorry, had a moment there 😅', type: 'template', confidence: 0.9 },
      { content: 'oops, let me try again', type: 'template', confidence: 0.9 }
    ]);
  }

  /**
   * Get cached response from previous successful interactions
   */
  private getCachedResponse(context: ErrorContext): FallbackResponse | null {
    const cacheKey = this.getCacheKey(context);
    const cached = this.lastSuccessfulResponses.get(cacheKey);
    
    if (cached && cached.length > 0) {
      const randomResponse = cached[Math.floor(Math.random() * cached.length)];
      return {
        content: randomResponse!,
        type: 'cached',
        confidence: 0.8
      };
    }
    
    return null;
  }

  /**
   * Get template-based response
   */
  private getTemplateResponse(context: ErrorContext): FallbackResponse | null {
    const responseType = this.determineResponseType(context);
    const templates = this.fallbackResponses.get(responseType);
    
    if (templates && templates.length > 0) {
      const randomTemplate = templates[Math.floor(Math.random() * templates.length)];
      return randomTemplate || null;
    }
    
    return null;
  }

  /**
   * Get simple fallback response
   */
  private getSimpleResponse(context: ErrorContext): FallbackResponse {
    const simpleResponses = [
      'hmm',
      'interesting',
      'yeah',
      'true',
      'lol',
      '👍',
      '😅',
      'fair point'
    ];
    
    const randomResponse = simpleResponses[Math.floor(Math.random() * simpleResponses.length)];
    
    return {
      content: randomResponse!,
      type: 'simple',
      confidence: 0.3
    };
  }

  /**
   * Determine response type based on context
   */
  private determineResponseType(context: ErrorContext): string {
    if (context.operation.includes('mention')) {
      return 'mention';
    }
    
    if (context.operation.includes('image')) {
      return 'image';
    }
    
    if (context.operation.includes('dm')) {
      return 'dm';
    }
    
    if (context.operation.includes('error')) {
      return 'error';
    }
    
    return 'conversation';
  }

  /**
   * Get cache key for context
   */
  private getCacheKey(context: ErrorContext): string {
    return `${context.operation}_${context.userId || 'unknown'}`;
  }

  /**
   * Cache successful response for future fallback use
   */
  cacheSuccessfulResponse(context: ErrorContext, response: string): void {
    const cacheKey = this.getCacheKey(context);
    
    if (!this.lastSuccessfulResponses.has(cacheKey)) {
      this.lastSuccessfulResponses.set(cacheKey, []);
    }
    
    const cached = this.lastSuccessfulResponses.get(cacheKey)!;
    cached.push(response);
    
    // Keep only last 5 responses
    if (cached.length > 5) {
      cached.shift();
    }
  }

  /**
   * Calculate rate limit delay based on error details
   */
  private calculateRateLimitDelay(error: AIModelError): number {
    // If retry-after is provided, use it
    if (error.retryAfter) {
      return error.retryAfter * 1000; // Convert to milliseconds
    }
    
    // Determine delay based on rate limit type
    switch (error.rateLimitType) {
      case 'requests':
        return 60000; // 1 minute for request rate limits
      case 'tokens':
        return 30000; // 30 seconds for token rate limits
      case 'concurrent':
        return 5000; // 5 seconds for concurrent request limits
      default:
        return 15000; // 15 seconds default
    }
  }

  /**
   * Calculate quota reset delay
   */
  private calculateQuotaResetDelay(): number {
    // Most APIs reset quotas at the start of the next minute/hour
    const now = new Date();
    const nextMinute = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes() + 1, 0, 0);
    return nextMinute.getTime() - now.getTime();
  }

  // Error type detection methods
  private isRateLimitError(error: AIModelError): boolean {
    return error.status === 429 || 
           error.message.toLowerCase().includes('rate limit') ||
           error.message.toLowerCase().includes('quota exceeded');
  }

  private isTimeoutError(error: AIModelError): boolean {
    return error.message.toLowerCase().includes('timeout') ||
           error.message.toLowerCase().includes('timed out');
  }

  private isContentPolicyError(error: AIModelError): boolean {
    return error.message.toLowerCase().includes('content policy') ||
           error.message.toLowerCase().includes('safety') ||
           error.message.toLowerCase().includes('blocked');
  }

  private isModelUnavailableError(error: AIModelError): boolean {
    return error.status === 503 ||
           error.message.toLowerCase().includes('unavailable') ||
           error.message.toLowerCase().includes('service temporarily');
  }

  private isAPIKeyError(error: AIModelError): boolean {
    return error.status === 401 ||
           error.message.toLowerCase().includes('api key') ||
           error.message.toLowerCase().includes('unauthorized');
  }
}

/**
 * AI Error Handler with Circuit Breaker Integration
 */
export class ResilientAIErrorHandler extends GeminiErrorHandler {
  private circuitBreakerManager = globalCircuitBreakerManager;

  /**
   * Execute AI operation with circuit breaker protection
   */
  async executeWithProtection<T>(
    operation: () => Promise<T>,
    context: ErrorContext,
    serviceName: string = 'ai-service'
  ): Promise<T> {
    try {
      return await this.circuitBreakerManager.executeWithCircuitBreaker(
        serviceName,
        operation,
        context
      );
    } catch (error) {
      const aiError = error as AIModelError;
      const errorResponse = await this.handleAIError(aiError, context);
      
      if (errorResponse.shouldRetry && errorResponse.delay) {
        // Wait for the specified delay
        await new Promise(resolve => setTimeout(resolve, errorResponse.delay));
        
        // Retry the operation
        return this.executeWithProtection(operation, context, serviceName);
      }
      
      // Execute fallback action if available
      if (errorResponse.fallbackAction) {
        await errorResponse.fallbackAction();
      }
      
      throw error;
    }
  }

  /**
   * Get circuit breaker statistics for AI services
   */
  getCircuitBreakerStats(): Record<string, any> {
    return this.circuitBreakerManager.getAllStatistics();
  }
}

// Global AI error handler instance
export const globalAIErrorHandler = new ResilientAIErrorHandler();