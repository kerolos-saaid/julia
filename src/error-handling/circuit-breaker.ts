/**
 * Circuit Breaker Implementation
 * Prevents cascading failures by temporarily blocking operations to failing services
 */

import { CircuitBreaker, CircuitBreakerConfig, ErrorContext } from './interfaces.js';

export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class ServiceCircuitBreaker implements CircuitBreaker {
  private state: CircuitBreakerState = 'CLOSED';
  private failureCount: number = 0;
  private lastFailureTime: Date | null = null;
  private nextAttemptTime: Date | null = null;
  private successCount: number = 0;

  private static readonly DEFAULT_CONFIG: CircuitBreakerConfig = {
    failureThreshold: 5,
    resetTimeout: 60000, // 1 minute
    monitoringPeriod: 300000 // 5 minutes
  };

  constructor(
    private config: CircuitBreakerConfig = ServiceCircuitBreaker.DEFAULT_CONFIG,
    private serviceName: string = 'unknown'
  ) {}

  /**
   * Execute an operation through the circuit breaker
   */
  async execute<T>(operation: () => Promise<T>, context: ErrorContext): Promise<T> {
    // Check if circuit breaker should allow the operation
    if (!this.canExecute()) {
      throw new Error(`Circuit breaker is OPEN for ${this.serviceName}. Operation blocked.`);
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure(error as Error, context);
      throw error;
    }
  }

  /**
   * Check if the circuit breaker allows execution
   */
  private canExecute(): boolean {
    const now = new Date();

    switch (this.state) {
      case 'CLOSED':
        return true;

      case 'OPEN':
        // Check if enough time has passed to try again
        if (this.nextAttemptTime && now >= this.nextAttemptTime) {
          this.state = 'HALF_OPEN';
          this.successCount = 0;
          console.log(`🔄 Circuit breaker for ${this.serviceName} transitioning to HALF_OPEN`);
          return true;
        }
        return false;

      case 'HALF_OPEN':
        return true;

      default:
        return false;
    }
  }

  /**
   * Handle successful operation
   */
  private onSuccess(): void {
    this.successCount++;

    if (this.state === 'HALF_OPEN') {
      // If we've had enough successes, close the circuit
      if (this.successCount >= 3) {
        this.reset();
        console.log(`✅ Circuit breaker for ${this.serviceName} reset to CLOSED after successful recovery`);
      }
    } else if (this.state === 'CLOSED') {
      // Reset failure count on success
      this.failureCount = 0;
    }
  }

  /**
   * Handle failed operation
   */
  private onFailure(error: Error, context: ErrorContext): void {
    this.failureCount++;
    this.lastFailureTime = new Date();

    console.warn(`⚠️ Circuit breaker for ${this.serviceName} recorded failure ${this.failureCount}/${this.config.failureThreshold}:`, error.message);

    if (this.state === 'HALF_OPEN') {
      // If we fail in half-open state, go back to open
      this.state = 'OPEN';
      this.nextAttemptTime = new Date(Date.now() + this.config.resetTimeout);
      console.log(`🔴 Circuit breaker for ${this.serviceName} failed in HALF_OPEN, returning to OPEN`);
    } else if (this.state === 'CLOSED' && this.failureCount >= this.config.failureThreshold) {
      // If we've exceeded the failure threshold, open the circuit
      this.state = 'OPEN';
      this.nextAttemptTime = new Date(Date.now() + this.config.resetTimeout);
      console.log(`🔴 Circuit breaker for ${this.serviceName} OPENED due to ${this.failureCount} failures`);
    }
  }

  /**
   * Get current circuit breaker state
   */
  getState(): CircuitBreakerState {
    return this.state;
  }

  /**
   * Get current failure count
   */
  getFailureCount(): number {
    return this.failureCount;
  }

  /**
   * Get last failure time
   */
  getLastFailureTime(): Date | null {
    return this.lastFailureTime;
  }

  /**
   * Reset circuit breaker to closed state
   */
  reset(): void {
    this.state = 'CLOSED';
    this.failureCount = 0;
    this.lastFailureTime = null;
    this.nextAttemptTime = null;
    this.successCount = 0;
  }

  /**
   * Force circuit breaker to open state (for testing or manual intervention)
   */
  forceOpen(): void {
    this.state = 'OPEN';
    this.nextAttemptTime = new Date(Date.now() + this.config.resetTimeout);
    console.log(`🔴 Circuit breaker for ${this.serviceName} manually forced to OPEN`);
  }

  /**
   * Get circuit breaker statistics
   */
  getStatistics(): {
    state: CircuitBreakerState;
    failureCount: number;
    successCount: number;
    lastFailureTime: Date | null;
    nextAttemptTime: Date | null;
    isHealthy: boolean;
  } {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
      nextAttemptTime: this.nextAttemptTime,
      isHealthy: this.state === 'CLOSED' && this.failureCount < this.config.failureThreshold / 2
    };
  }
}

/**
 * Circuit Breaker Manager for managing multiple service circuit breakers
 */
export class CircuitBreakerManager {
  private circuitBreakers: Map<string, ServiceCircuitBreaker> = new Map();

  /**
   * Get or create a circuit breaker for a service
   */
  getCircuitBreaker(serviceName: string, config?: CircuitBreakerConfig): ServiceCircuitBreaker {
    if (!this.circuitBreakers.has(serviceName)) {
      this.circuitBreakers.set(serviceName, new ServiceCircuitBreaker(config, serviceName));
    }
    return this.circuitBreakers.get(serviceName)!;
  }

  /**
   * Execute operation through appropriate circuit breaker
   */
  async executeWithCircuitBreaker<T>(
    serviceName: string,
    operation: () => Promise<T>,
    context: ErrorContext,
    config?: CircuitBreakerConfig
  ): Promise<T> {
    const circuitBreaker = this.getCircuitBreaker(serviceName, config);
    return circuitBreaker.execute(operation, context);
  }

  /**
   * Get all circuit breaker statistics
   */
  getAllStatistics(): Record<string, ReturnType<ServiceCircuitBreaker['getStatistics']>> {
    const stats: Record<string, ReturnType<ServiceCircuitBreaker['getStatistics']>> = {};
    
    for (const [serviceName, circuitBreaker] of this.circuitBreakers) {
      stats[serviceName] = circuitBreaker.getStatistics();
    }
    
    return stats;
  }

  /**
   * Reset all circuit breakers
   */
  resetAll(): void {
    for (const circuitBreaker of this.circuitBreakers.values()) {
      circuitBreaker.reset();
    }
    console.log('🔄 All circuit breakers have been reset');
  }

  /**
   * Get health status of all services
   */
  getHealthStatus(): {
    healthy: string[];
    unhealthy: string[];
    open: string[];
    halfOpen: string[];
  } {
    const healthy: string[] = [];
    const unhealthy: string[] = [];
    const open: string[] = [];
    const halfOpen: string[] = [];

    for (const [serviceName, circuitBreaker] of this.circuitBreakers) {
      const stats = circuitBreaker.getStatistics();
      
      switch (stats.state) {
        case 'CLOSED':
          if (stats.isHealthy) {
            healthy.push(serviceName);
          } else {
            unhealthy.push(serviceName);
          }
          break;
        case 'OPEN':
          open.push(serviceName);
          break;
        case 'HALF_OPEN':
          halfOpen.push(serviceName);
          break;
      }
    }

    return { healthy, unhealthy, open, halfOpen };
  }
}

// Global circuit breaker manager instance
export const globalCircuitBreakerManager = new CircuitBreakerManager();