/**
 * Database Connection Pool Implementation
 * Provides connection pooling and automatic reconnection for database operations
 */

import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { ConnectionPool, ErrorContext } from './interfaces.js';
import { botConfig } from '../config.js';

export interface PoolConfig {
  minConnections: number;
  maxConnections: number;
  acquireTimeout: number; // milliseconds
  idleTimeout: number; // milliseconds
  reconnectInterval: number; // milliseconds
  healthCheckInterval: number; // milliseconds
}

export interface PooledConnection {
  id: string;
  client: SupabaseClient;
  createdAt: Date;
  lastUsed: Date;
  isActive: boolean;
  isHealthy: boolean;
}

export class DatabaseConnectionPool implements ConnectionPool {
  private connections: Map<string, PooledConnection> = new Map();
  private waitingQueue: Array<{
    resolve: (connection: PooledConnection) => void;
    reject: (error: Error) => void;
    timestamp: Date;
  }> = [];
  
  private healthCheckTimer: NodeJS.Timeout | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private isShuttingDown: boolean = false;

  private static readonly DEFAULT_CONFIG: PoolConfig = {
    minConnections: 2,
    maxConnections: 10,
    acquireTimeout: 30000, // 30 seconds
    idleTimeout: 300000, // 5 minutes
    reconnectInterval: 5000, // 5 seconds
    healthCheckInterval: 60000 // 1 minute
  };

  constructor(
    private config: PoolConfig = DatabaseConnectionPool.DEFAULT_CONFIG,
    autoInitialize: boolean = true
  ) {
    if (autoInitialize) {
      this.initialize();
    }
  }

  /**
   * Initialize the connection pool
   */
  private async initialize(): Promise<void> {
    console.log('🔧 Initializing database connection pool...');
    
    // Create minimum connections
    for (let i = 0; i < this.config.minConnections; i++) {
      try {
        await this.createConnection();
      } catch (error) {
        console.error(`Failed to create initial connection ${i + 1}:`, error);
      }
    }

    // Start health check timer
    this.startHealthCheck();
    
    console.log(`✅ Database connection pool initialized with ${this.connections.size} connections`);
  }

  /**
   * Get a connection from the pool
   */
  async getConnection(): Promise<PooledConnection> {
    if (this.isShuttingDown) {
      throw new Error('Connection pool is shutting down');
    }

    // Try to get an available connection
    const availableConnection = this.getAvailableConnection();
    if (availableConnection) {
      availableConnection.lastUsed = new Date();
      availableConnection.isActive = true;
      return availableConnection;
    }

    // If no available connections and we can create more
    if (this.connections.size < this.config.maxConnections) {
      try {
        const newConnection = await this.createConnection();
        newConnection.isActive = true;
        return newConnection;
      } catch (error) {
        console.error('Failed to create new connection:', error);
      }
    }

    // Wait for a connection to become available
    return this.waitForConnection();
  }

  /**
   * Release a connection back to the pool
   */
  releaseConnection(connection: PooledConnection): void {
    const pooledConnection = this.connections.get(connection.id);
    if (pooledConnection) {
      pooledConnection.isActive = false;
      pooledConnection.lastUsed = new Date();
      
      // If there are waiting requests, fulfill the next one
      if (this.waitingQueue.length > 0) {
        const waiter = this.waitingQueue.shift();
        if (waiter) {
          pooledConnection.isActive = true;
          waiter.resolve(pooledConnection);
        }
      }
    }
  }

  /**
   * Close all connections in the pool
   */
  async closeAllConnections(): Promise<void> {
    this.isShuttingDown = true;
    
    // Clear timers
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }
    
    if (this.reconnectTimer) {
      clearInterval(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    // Reject all waiting requests
    while (this.waitingQueue.length > 0) {
      const waiter = this.waitingQueue.shift();
      if (waiter) {
        waiter.reject(new Error('Connection pool is shutting down'));
      }
    }

    // Close all connections
    for (const connection of this.connections.values()) {
      try {
        // Supabase client doesn't have explicit close method
        // but we can mark them as inactive
        connection.isActive = false;
        connection.isHealthy = false;
      } catch (error) {
        console.error('Error closing connection:', error);
      }
    }

    this.connections.clear();
    console.log('🔒 All database connections closed');
  }

  /**
   * Get number of active connections
   */
  getActiveConnections(): number {
    return Array.from(this.connections.values()).filter(conn => conn.isActive).length;
  }

  /**
   * Get number of idle connections
   */
  getIdleConnections(): number {
    return Array.from(this.connections.values()).filter(conn => !conn.isActive).length;
  }

  /**
   * Check if the pool is healthy
   */
  isHealthy(): boolean {
    const healthyConnections = Array.from(this.connections.values()).filter(conn => conn.isHealthy).length;
    return healthyConnections >= this.config.minConnections;
  }

  /**
   * Create a new connection
   */
  private async createConnection(): Promise<PooledConnection> {
    const connectionId = `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const client = createClient(
      botConfig.supabase.url,
      botConfig.supabase.serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
        db: {
          schema: 'public',
        },
      }
    );

    const connection: PooledConnection = {
      id: connectionId,
      client,
      createdAt: new Date(),
      lastUsed: new Date(),
      isActive: false,
      isHealthy: true
    };

    // Test the connection
    try {
      await this.testConnection(connection);
      this.connections.set(connectionId, connection);
      console.log(`✅ Created new database connection: ${connectionId}`);
      return connection;
    } catch (error) {
      console.error(`❌ Failed to create database connection: ${connectionId}`, error);
      throw error;
    }
  }

  /**
   * Get an available connection from the pool
   */
  private getAvailableConnection(): PooledConnection | null {
    for (const connection of this.connections.values()) {
      if (!connection.isActive && connection.isHealthy) {
        return connection;
      }
    }
    return null;
  }

  /**
   * Wait for a connection to become available
   */
  private waitForConnection(): Promise<PooledConnection> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        // Remove from queue
        const index = this.waitingQueue.findIndex(w => w.resolve === resolve);
        if (index !== -1) {
          this.waitingQueue.splice(index, 1);
        }
        reject(new Error(`Connection acquire timeout after ${this.config.acquireTimeout}ms`));
      }, this.config.acquireTimeout);

      this.waitingQueue.push({
        resolve: (connection) => {
          clearTimeout(timeout);
          resolve(connection);
        },
        reject: (error) => {
          clearTimeout(timeout);
          reject(error);
        },
        timestamp: new Date()
      });
    });
  }

  /**
   * Test if a connection is healthy
   */
  private async testConnection(connection: PooledConnection): Promise<boolean> {
    try {
      const { error } = await connection.client
        .from('user_profiles')
        .select('count')
        .limit(1);
      
      const isHealthy = !error;
      connection.isHealthy = isHealthy;
      return isHealthy;
    } catch (error) {
      connection.isHealthy = false;
      return false;
    }
  }

  /**
   * Start periodic health checks
   */
  private startHealthCheck(): void {
    this.healthCheckTimer = setInterval(async () => {
      await this.performHealthCheck();
    }, this.config.healthCheckInterval);
  }

  /**
   * Perform health check on all connections
   */
  private async performHealthCheck(): Promise<void> {
    console.log('🔍 Performing database connection health check...');
    
    const healthCheckPromises = Array.from(this.connections.values()).map(async (connection) => {
      if (!connection.isActive) {
        const isHealthy = await this.testConnection(connection);
        if (!isHealthy) {
          console.warn(`⚠️ Unhealthy connection detected: ${connection.id}`);
          await this.replaceConnection(connection);
        }
      }
    });

    await Promise.allSettled(healthCheckPromises);

    // Clean up idle connections that have exceeded idle timeout
    await this.cleanupIdleConnections();

    // Ensure minimum connections
    await this.ensureMinimumConnections();

    const stats = this.getPoolStatistics();
    console.log(`📊 Pool health check complete: ${stats.healthy}/${stats.total} healthy connections`);
  }

  /**
   * Replace an unhealthy connection
   */
  private async replaceConnection(oldConnection: PooledConnection): Promise<void> {
    try {
      // Remove old connection
      this.connections.delete(oldConnection.id);
      
      // Create new connection
      await this.createConnection();
      
      console.log(`🔄 Replaced unhealthy connection: ${oldConnection.id}`);
    } catch (error) {
      console.error('Failed to replace unhealthy connection:', error);
    }
  }

  /**
   * Clean up connections that have been idle too long
   */
  private async cleanupIdleConnections(): Promise<void> {
    const now = new Date();
    const connectionsToRemove: PooledConnection[] = [];

    for (const connection of this.connections.values()) {
      if (!connection.isActive) {
        const idleTime = now.getTime() - connection.lastUsed.getTime();
        if (idleTime > this.config.idleTimeout && this.connections.size > this.config.minConnections) {
          connectionsToRemove.push(connection);
        }
      }
    }

    for (const connection of connectionsToRemove) {
      this.connections.delete(connection.id);
      console.log(`🧹 Cleaned up idle connection: ${connection.id}`);
    }
  }

  /**
   * Ensure minimum number of connections
   */
  private async ensureMinimumConnections(): Promise<void> {
    const currentConnections = this.connections.size;
    if (currentConnections < this.config.minConnections) {
      const connectionsNeeded = this.config.minConnections - currentConnections;
      
      for (let i = 0; i < connectionsNeeded; i++) {
        try {
          await this.createConnection();
        } catch (error) {
          console.error(`Failed to create minimum connection ${i + 1}/${connectionsNeeded}:`, error);
        }
      }
    }
  }

  /**
   * Get pool statistics
   */
  getPoolStatistics(): {
    total: number;
    active: number;
    idle: number;
    healthy: number;
    unhealthy: number;
    waiting: number;
  } {
    const connections = Array.from(this.connections.values());
    
    return {
      total: connections.length,
      active: connections.filter(c => c.isActive).length,
      idle: connections.filter(c => !c.isActive).length,
      healthy: connections.filter(c => c.isHealthy).length,
      unhealthy: connections.filter(c => !c.isHealthy).length,
      waiting: this.waitingQueue.length
    };
  }
}

// Global connection pool instance - lazy initialization to avoid issues in tests
export const globalConnectionPool = new DatabaseConnectionPool(undefined, false);