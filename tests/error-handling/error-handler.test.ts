/**
 * Error Handler Tests
 * Basic tests to verify error handling functionality
 */

import { describe, it, expect, beforeEach } from 'bun:test';
import { 
  ComprehensiveErrorHandler,
  ErrorHandlingUtils,
  ExponentialBackoffRetryManager,
  ServiceCircuitBreaker,
  ErrorSeverity,
  ErrorCategory
} from '../../src/error-handling/index.js';

describe('Error Handling System', () => {
  let errorHandler: ComprehensiveErrorHandler;
  let retryManager: ExponentialBackoffRetryManager;
  let circuitBreaker: ServiceCircuitBreaker;

  beforeEach(() => {
    errorHandler = new ComprehensiveErrorHandler();
    retryManager = new ExponentialBackoffRetryManager();
    circuitBreaker = new ServiceCircuitBreaker(undefined, 'test-service');
  });

  describe('ComprehensiveErrorHandler', () => {
    it('should handle generic errors', async () => {
      const context = ErrorHandlingUtils.createContext('test-operation');
      const error = new Error('Test error');

      const response = await errorHandler.handleError(error, context);

      expect(response).toBeDefined();
      expect(response.shouldRetry).toBeDefined();
      expect(response.userMessage).toBeDefined();
    });

    it('should classify errors correctly', async () => {
      const context = ErrorHandlingUtils.createContext('test-operation');
      
      // Test rate limit error
      const rateLimitError = new Error('Rate limit exceeded');
      const rateLimitResponse = await errorHandler.handleError(rateLimitError, context);
      expect(rateLimitResponse.shouldRetry).toBe(true); // Rate limit errors are retryable

      // Test network error
      const networkError = new Error('ECONNRESET: Connection reset');
      const networkResponse = await errorHandler.handleError(networkError, context);
      expect(networkResponse.shouldRetry).toBe(true); // Network errors are retryable
    });

    it('should track error metrics', async () => {
      const context = ErrorHandlingUtils.createContext('test-operation');
      const error = new Error('Test error');

      await errorHandler.handleError(error, context);

      const metrics = errorHandler.getErrorMetrics();
      expect(metrics.totalErrors).toBe(1);
      expect(metrics.errorsByType['Error']).toBe(1);
      expect(metrics.errorsByOperation['test-operation']).toBe(1);
    });
  });

  describe('ExponentialBackoffRetryManager', () => {
    it('should calculate delay correctly', () => {
      const config = {
        maxAttempts: 3,
        baseDelay: 1000,
        maxDelay: 10000,
        backoffMultiplier: 2,
        jitter: false
      };

      const delay1 = retryManager.calculateDelay(1, config);
      const delay2 = retryManager.calculateDelay(2, config);
      const delay3 = retryManager.calculateDelay(3, config);

      expect(delay1).toBe(1000);
      expect(delay2).toBe(2000);
      expect(delay3).toBe(4000);
    });

    it('should respect max delay', () => {
      const config = {
        maxAttempts: 10,
        baseDelay: 1000,
        maxDelay: 5000,
        backoffMultiplier: 2,
        jitter: false
      };

      const delay = retryManager.calculateDelay(10, config);
      expect(delay).toBeLessThanOrEqual(5000);
    });

    it('should execute operation successfully', async () => {
      const context = ErrorHandlingUtils.createContext('test-retry');
      let attempts = 0;

      const operation = async () => {
        attempts++;
        if (attempts < 2) {
          throw new Error('Temporary failure');
        }
        return 'success';
      };

      const config = {
        maxAttempts: 3,
        baseDelay: 10, // Short delay for testing
        maxDelay: 100,
        backoffMultiplier: 2,
        jitter: false
      };

      const result = await retryManager.executeWithRetry(operation, config, context);
      expect(result).toBe('success');
      expect(attempts).toBe(2);
    });
  });

  describe('ServiceCircuitBreaker', () => {
    it('should start in CLOSED state', () => {
      expect(circuitBreaker.getState()).toBe('CLOSED');
      expect(circuitBreaker.getFailureCount()).toBe(0);
    });

    it('should execute operation successfully', async () => {
      const context = ErrorHandlingUtils.createContext('test-circuit-breaker');
      const operation = async () => 'success';

      const result = await circuitBreaker.execute(operation, context);
      expect(result).toBe('success');
      expect(circuitBreaker.getState()).toBe('CLOSED');
    });

    it('should track failures', async () => {
      const context = ErrorHandlingUtils.createContext('test-circuit-breaker');
      const operation = async () => {
        throw new Error('Test failure');
      };

      try {
        await circuitBreaker.execute(operation, context);
      } catch (error) {
        // Expected to fail
      }

      expect(circuitBreaker.getFailureCount()).toBe(1);
    });

    it('should get statistics', () => {
      const stats = circuitBreaker.getStatistics();
      
      expect(stats.state).toBe('CLOSED');
      expect(stats.failureCount).toBe(0);
      expect(stats.successCount).toBe(0);
      expect(stats.isHealthy).toBe(true);
    });
  });

  describe('ErrorHandlingUtils', () => {
    it('should create error context', () => {
      const context = ErrorHandlingUtils.createContext(
        'test-operation',
        'user123',
        'channel456',
        'message789',
        { extra: 'data' }
      );

      expect(context.operation).toBe('test-operation');
      expect(context.userId).toBe('user123');
      expect(context.channelId).toBe('channel456');
      expect(context.messageId).toBe('message789');
      expect(context.metadata?.extra).toBe('data');
      expect(context.timestamp).toBeInstanceOf(Date);
    });

    it('should get system health', async () => {
      const health = await ErrorHandlingUtils.getSystemHealth();
      
      expect(health.overall).toBeDefined();
      expect(health.metrics).toBeDefined();
      expect(health.recentErrors).toBeDefined();
    });

    it('should get error metrics', async () => {
      const metrics = await ErrorHandlingUtils.getErrorMetrics();
      
      expect(metrics.totalErrors).toBeDefined();
      expect(metrics.errorsByType).toBeDefined();
      expect(metrics.errorsByOperation).toBeDefined();
    });
  });
});