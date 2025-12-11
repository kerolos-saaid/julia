/**
 * Database module exports
 * Central export point for all database-related functionality
 */

// Core interfaces and types
export * from './interfaces.js';

// Validation functions and utilities
export * from './validation.js';

// Supabase client and connection management
export * from './supabase-client.js';

// User profile management
export { UserProfileManager } from './user-profile-manager.js';

// Memory management
export { MemoryManager } from './memory-manager.js';

// Complete Memory System
export { MemorySystem } from './memory-system.js';
export { MemoryIngestionPipeline } from './memory-ingestion.js';
export { MemoryRetrievalSystem } from './memory-retrieval.js';

// Channel state management
export { ChannelStateManager } from './channel-state-manager.js';

// Database setup and utilities
export { DatabaseSetup, initializeDatabase, verifyDatabaseConnection } from './setup.js';

// Database integration and logging services
export { DatabaseIntegrationService } from './database-integration-service.js';
export { DatabaseLogger } from './database-logger.js';
export { MessageRoutingTracker } from './message-routing-tracker.js';

// Re-export commonly used types for convenience
export type {
  UserProfile,
  ProfileUpdate,
  RelationshipStatus,
  Memory,
  ChannelState,
  DatabaseResult,
  InteractionAnalysis,
} from './interfaces.js';

// Memory system types
export type {
  MemoryIngestionResult,
  ProcessedText,
  SearchResult,
  RetrievalOptions,
  MemoryInjectionContext,
  MemoryStats,
} from './memory-system.js';

// Database integration types
export type {
  DatabaseOperation,
  ProfileOperation,
  MemoryOperation,
  VectorOperation,
  IntegrationFlow,
  MessageRoutingFlow,
  DatabaseError,
  OperationMetrics,
} from './database-logger.js';

// Message routing tracker types
export type {
  MessageRoutingContext,
  SmartFilterAnalysis,
  RoutingDecision,
  AIProcessingInfo,
} from './message-routing-tracker.js';