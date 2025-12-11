/**
 * Error Handling Interfaces
 * Comprehensive error handling system for Discord API, AI models, and database failures
 */

export interface ErrorContext {
  operation: string;
  timestamp: Date;
  userId?: string;
  channelId?: string;
  messageId?: string;
  metadata?: Record<string, any>;
}

export interface RetryConfig {
  maxAttempts: number;
  baseDelay: number; // milliseconds
  maxDelay: number; // milliseconds
  backoffMultiplier: number;
  jitter: boolean;
}

export interface CircuitBreakerConfig {
  failureThreshold: number;
  resetTimeout: number; // milliseconds
  monitoringPeriod: number; // milliseconds
}

export interface ErrorResponse {
  shouldRetry: boolean;
  fallbackAction?: () => Promise<void>;
  userMessage?: string;
  delay?: number;
}

export interface FallbackResponse {
  content: string;
  type: 'cached' | 'template' | 'simple';
  confidence: number;
}

// Discord Error Types
export interface DiscordError extends Error {
  code?: number | string;
  status?: number;
  retryAfter?: number;
  method?: string;
  path?: string;
}

export interface DiscordErrorHandler {
  handleRateLimit(error: DiscordError, context: ErrorContext): Promise<ErrorResponse>;
  handleNetworkError(error: DiscordError, context: ErrorContext): Promise<ErrorResponse>;
  handlePermissionError(error: DiscordError, context: ErrorContext): Promise<ErrorResponse>;
  handleDiscordError(error: DiscordError, context: ErrorContext): Promise<ErrorResponse>;
}

// AI Model Error Types
export interface AIModelError extends Error {
  code?: string;
  status?: number;
  retryAfter?: number;
  model?: string;
  tokenCount?: number;
  rateLimitType?: 'requests' | 'tokens' | 'concurrent';
}

export interface AIErrorHandler {
  handleRateLimit(error: AIModelError, context: ErrorContext): Promise<ErrorResponse>;
  handleTimeout(error: AIModelError, context: ErrorContext): Promise<ErrorResponse>;
  handleContentPolicy(error: AIModelError, context: ErrorContext): Promise<ErrorResponse>;
  handleModelUnavailable(error: AIModelError, context: ErrorContext): Promise<ErrorResponse>;
  handleAPIKeyExhaustion(error: AIModelError, context: ErrorContext): Promise<ErrorResponse>;
  handleAIError(error: AIModelError, context: ErrorContext): Promise<ErrorResponse>;
  getFallbackResponse(context: ErrorContext): Promise<FallbackResponse>;
}

// Database Error Types
export interface DatabaseError extends Error {
  code?: string;
  severity?: string;
  detail?: string;
  hint?: string;
  position?: string;
  internalPosition?: string;
  internalQuery?: string;
  where?: string;
  schema?: string;
  table?: string;
  column?: string;
  dataType?: string;
  constraint?: string;
}

export interface DatabaseErrorHandler {
  handleConnectionError(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse>;
  handleQueryTimeout(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse>;
  handleConstraintViolation(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse>;
  handleDataCorruption(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse>;
  handleDatabaseError(error: DatabaseError, context: ErrorContext): Promise<ErrorResponse>;
}

// Circuit Breaker Interface
export interface CircuitBreaker {
  execute<T>(operation: () => Promise<T>, context: ErrorContext): Promise<T>;
  getState(): 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  getFailureCount(): number;
  getLastFailureTime(): Date | null;
  reset(): void;
}

// Connection Pool Interface
export interface ConnectionPool {
  getConnection(): Promise<any>;
  releaseConnection(connection: any): void;
  closeAllConnections(): Promise<void>;
  getActiveConnections(): number;
  getIdleConnections(): number;
  isHealthy(): boolean;
}

// Retry Manager Interface
export interface RetryManager {
  executeWithRetry<T>(
    operation: () => Promise<T>,
    config: RetryConfig,
    context: ErrorContext
  ): Promise<T>;
  calculateDelay(attempt: number, config: RetryConfig): number;
}

// Comprehensive Error Handler Interface
export interface ErrorHandler {
  discord: DiscordErrorHandler;
  ai: AIErrorHandler;
  database: DatabaseErrorHandler;
  circuitBreaker: CircuitBreaker;
  retryManager: RetryManager;
  
  handleError(error: Error, context: ErrorContext): Promise<ErrorResponse>;
  logError(error: Error, context: ErrorContext): void;
  getErrorMetrics(): ErrorMetrics;
}

export interface ErrorMetrics {
  totalErrors: number;
  errorsByType: Record<string, number>;
  errorsByOperation: Record<string, number>;
  averageRecoveryTime: number;
  circuitBreakerTrips: number;
  retrySuccessRate: number;
  lastErrorTime: Date | null;
}

// Error Classification
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export enum ErrorCategory {
  NETWORK = 'network',
  RATE_LIMIT = 'rate_limit',
  PERMISSION = 'permission',
  VALIDATION = 'validation',
  TIMEOUT = 'timeout',
  UNAVAILABLE = 'unavailable',
  UNKNOWN = 'unknown'
}

export interface ErrorClassification {
  severity: ErrorSeverity;
  category: ErrorCategory;
  isRetryable: boolean;
  requiresUserNotification: boolean;
}