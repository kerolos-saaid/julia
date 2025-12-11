/**
 * UserProfileManager - CRUD operations for user profiles
 * Handles all database operations related to user profiles with validation and comprehensive error handling
 */

import { getSupabaseClient, SupabaseClientType } from './supabase-client.js';
import { 
  UserProfile, 
  ProfileUpdate, 
  DatabaseResult, 
  InteractionAnalysis,
  RelationshipStatus 
} from './interfaces.js';
import { 
  validateUserProfile, 
  validateProfileUpdate, 
  validateUserId,
  createDefaultProfile,
  ValidationError 
} from './validation.js';
import { DatabaseFallbackService } from './database-fallback-service.js';
import { DatabaseLogger } from './database-logger.js';
import { globalDatabaseErrorHandler } from '../error-handling/database-error-handler.js';

export interface UserProfileManagerConfig {
  fallbackService?: DatabaseFallbackService;
  logger?: DatabaseLogger;
  enableErrorHandling?: boolean;
  operationTimeoutMs?: number;
}

export class UserProfileManager {
  private client: SupabaseClientType;
  private fallbackService: DatabaseFallbackService;
  private logger: DatabaseLogger;
  private enableErrorHandling: boolean;
  private operationTimeoutMs: number;

  constructor(config: UserProfileManagerConfig = {}) {
    this.client = getSupabaseClient();
    this.enableErrorHandling = config.enableErrorHandling !== false; // Default to true
    this.operationTimeoutMs = config.operationTimeoutMs || 10000; // 10 second default timeout
    this.logger = config.logger || new DatabaseLogger();
    
    // Initialize fallback service with error handling enabled
    this.fallbackService = config.fallbackService || new DatabaseFallbackService({
      enableMemoryFallback: this.enableErrorHandling,
      enableProfileFallback: this.enableErrorHandling,
      enableVectorFallback: this.enableErrorHandling,
      logger: this.logger
    });
    
    console.log(`👤 [Profile-Manager] Initialized with error handling: ${this.enableErrorHandling}, timeout: ${this.operationTimeoutMs}ms`);
  }

  /**
   * Creates a new user profile with default values with comprehensive error handling
   */
  async createProfile(userId: string): Promise<DatabaseResult<UserProfile>> {
    const startTime = Date.now();
    
    if (!this.enableErrorHandling) {
      return this.createProfileInternal(userId);
    }

    try {
      console.log(`👤 [Profile-Manager] Creating profile for user ${userId}`);
      
      const result = await this.executeWithTimeout(
        () => this.createProfileInternal(userId),
        this.operationTimeoutMs,
        'profile_creation'
      );
      
      const duration = Date.now() - startTime;
      
      if (result.success) {
        console.log(`✅ [Profile-Manager] Profile created successfully for user ${userId} in ${duration}ms`);
        
        // Log successful profile creation
        this.logger.logProfileOperation({
          type: 'create',
          userId,
          timestamp: new Date(),
          duration,
          success: true
        });
      } else {
        console.warn(`⚠️ [Profile-Manager] Profile creation returned failure for user ${userId}: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown profile creation error';
      console.error(`❌ [Profile-Manager] Profile creation failed for user ${userId}: ${errorMessage}`);
      
      // Log the error
      this.logger.logProfileOperation({
        type: 'create',
        userId,
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      // Use fallback service to handle the failure
      return this.handleProfileCreationFailure(userId, error as Error);
    }
  }

  /**
   * Internal profile creation method without error handling
   */
  private async createProfileInternal(userId: string): Promise<DatabaseResult<UserProfile>> {
    validateUserId(userId);
    
    const defaultProfile = createDefaultProfile(userId);
    validateUserProfile(defaultProfile);

    const { data, error } = await this.client
      .from('user_profiles')
      .insert({
        user_id: defaultProfile.userId,
        closeness_level: defaultProfile.closenessLevel,
        romance_score: defaultProfile.romanceScore,
        relationship_status: defaultProfile.relationshipStatus,
        vibe_check: defaultProfile.vibeCheck,
        sarcastic_tolerance: defaultProfile.sarcasticTolerance,
        interaction_count: defaultProfile.interactionCount,
        last_interaction: defaultProfile.lastInteraction.toISOString(),
        created_at: defaultProfile.createdAt.toISOString(),
        updated_at: defaultProfile.updatedAt.toISOString(),
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to create profile: ${error.message}`);
    }

    return { 
      success: true, 
      data: this.mapRowToProfile(data) 
    };
  }

  /**
   * Retrieves a user profile by user ID with comprehensive error handling
   */
  async getProfile(userId: string): Promise<DatabaseResult<UserProfile>> {
    const startTime = Date.now();
    
    if (!this.enableErrorHandling) {
      return this.getProfileInternal(userId);
    }

    try {
      console.log(`👤 [Profile-Manager] Retrieving profile for user ${userId}`);
      
      const result = await this.executeWithTimeout(
        () => this.getProfileInternal(userId),
        this.operationTimeoutMs,
        'profile_lookup'
      );
      
      const duration = Date.now() - startTime;
      
      if (result.success) {
        console.log(`✅ [Profile-Manager] Profile retrieved successfully for user ${userId} in ${duration}ms`);
        
        // Log successful profile lookup
        this.logger.logProfileOperation({
          type: 'lookup',
          userId,
          timestamp: new Date(),
          duration,
          success: true
        });
      } else {
        console.warn(`⚠️ [Profile-Manager] Profile retrieval returned failure for user ${userId}: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown profile retrieval error';
      console.error(`❌ [Profile-Manager] Profile retrieval failed for user ${userId}: ${errorMessage}`);
      
      // Log the error
      this.logger.logProfileOperation({
        type: 'lookup',
        userId,
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      // Use fallback service to handle the failure
      return this.handleProfileRetrievalFailure(userId, error as Error);
    }
  }

  /**
   * Internal profile retrieval method without error handling
   */
  private async getProfileInternal(userId: string): Promise<DatabaseResult<UserProfile>> {
    validateUserId(userId);

    const { data, error } = await this.client
      .from('user_profiles')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No rows found - create a new profile
        return await this.createProfile(userId);
      }
      throw new Error(`Failed to fetch profile: ${error.message}`);
    }

    return { 
      success: true, 
      data: this.mapRowToProfile(data) 
    };
  }

  /**
   * Updates an existing user profile with comprehensive error handling
   */
  async updateProfile(userId: string, updates: ProfileUpdate): Promise<DatabaseResult<UserProfile>> {
    const startTime = Date.now();
    
    if (!this.enableErrorHandling) {
      return this.updateProfileInternal(userId, updates);
    }

    try {
      console.log(`👤 [Profile-Manager] Updating profile for user ${userId} with fields: ${Object.keys(updates).join(', ')}`);
      
      const result = await this.executeWithTimeout(
        () => this.updateProfileInternal(userId, updates),
        this.operationTimeoutMs,
        'profile_update'
      );
      
      const duration = Date.now() - startTime;
      
      if (result.success) {
        console.log(`✅ [Profile-Manager] Profile updated successfully for user ${userId} in ${duration}ms`);
        
        // Log successful profile update
        this.logger.logProfileOperation({
          type: 'update',
          userId,
          fieldsUpdated: Object.keys(updates),
          timestamp: new Date(),
          duration,
          success: true
        });
      } else {
        console.warn(`⚠️ [Profile-Manager] Profile update returned failure for user ${userId}: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown profile update error';
      console.error(`❌ [Profile-Manager] Profile update failed for user ${userId}: ${errorMessage}`);
      
      // Log the error
      this.logger.logProfileOperation({
        type: 'update',
        userId,
        fieldsUpdated: Object.keys(updates),
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      // Use fallback service to handle the failure
      return this.handleProfileUpdateFailure(userId, updates, error as Error);
    }
  }

  /**
   * Internal profile update method without error handling
   */
  private async updateProfileInternal(userId: string, updates: ProfileUpdate): Promise<DatabaseResult<UserProfile>> {
    validateUserId(userId);
    validateProfileUpdate(updates);

    // Prepare update object with proper field mapping
    const updateData: any = {
      updated_at: new Date().toISOString(),
    };

    if (updates.closenessLevel !== undefined) {
      updateData.closeness_level = updates.closenessLevel;
    }
    if (updates.romanceScore !== undefined) {
      updateData.romance_score = updates.romanceScore;
    }
    if (updates.relationshipStatus !== undefined) {
      updateData.relationship_status = updates.relationshipStatus;
    }
    if (updates.vibeCheck !== undefined) {
      updateData.vibe_check = updates.vibeCheck;
    }
    if (updates.sarcasticTolerance !== undefined) {
      updateData.sarcastic_tolerance = updates.sarcasticTolerance;
    }
    if (updates.interactionCount !== undefined) {
      updateData.interaction_count = updates.interactionCount;
    }
    if (updates.lastInteraction !== undefined) {
      updateData.last_interaction = updates.lastInteraction.toISOString();
    }

    const { data, error } = await this.client
      .from('user_profiles')
      .update(updateData)
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update profile: ${error.message}`);
    }

    return { 
      success: true, 
      data: this.mapRowToProfile(data) 
    };
  }

  /**
   * Deletes a user profile
   */
  async deleteProfile(userId: string): Promise<DatabaseResult<boolean>> {
    try {
      validateUserId(userId);

      const { error } = await this.client
        .from('user_profiles')
        .delete()
        .eq('user_id', userId);

      if (error) {
        return { success: false, error: `Failed to delete profile: ${error.message}` };
      }

      return { success: true, data: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Profile deletion failed: ${message}` };
    }
  }

  /**
   * Increments the interaction count for a user with comprehensive error handling
   */
  async incrementInteractionCount(userId: string): Promise<DatabaseResult<UserProfile>> {
    const startTime = Date.now();
    
    if (!this.enableErrorHandling) {
      return this.incrementInteractionCountInternal(userId);
    }

    try {
      console.log(`👤 [Profile-Manager] Incrementing interaction count for user ${userId}`);
      
      const result = await this.executeWithTimeout(
        () => this.incrementInteractionCountInternal(userId),
        this.operationTimeoutMs,
        'interaction_increment'
      );
      
      const duration = Date.now() - startTime;
      
      if (result.success) {
        console.log(`✅ [Profile-Manager] Interaction count incremented successfully for user ${userId} in ${duration}ms`);
        
        // Log successful interaction count increment
        this.logger.logProfileOperation({
          type: 'update',
          userId,
          fieldsUpdated: ['interactionCount', 'lastInteraction'],
          timestamp: new Date(),
          duration,
          success: true
        });
      } else {
        console.warn(`⚠️ [Profile-Manager] Interaction count increment returned failure for user ${userId}: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown interaction count increment error';
      console.error(`❌ [Profile-Manager] Interaction count increment failed for user ${userId}: ${errorMessage}`);
      
      // Log the error
      this.logger.logProfileOperation({
        type: 'update',
        userId,
        fieldsUpdated: ['interactionCount', 'lastInteraction'],
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      // Use fallback service to handle the failure
      const updates: ProfileUpdate = {
        interactionCount: 1, // Default increment
        lastInteraction: new Date()
      };
      
      return this.handleProfileUpdateFailure(userId, updates, error as Error);
    }
  }

  /**
   * Internal interaction count increment method without error handling
   */
  private async incrementInteractionCountInternal(userId: string): Promise<DatabaseResult<UserProfile>> {
    validateUserId(userId);

    // For now, we'll fetch current count and increment it
    // In production, this should use a proper SQL increment
    const currentProfile = await this.getProfileInternal(userId);
    if (!currentProfile.success || !currentProfile.data) {
      throw new Error('Profile not found for interaction count increment');
    }

    const { data, error } = await this.client
      .from('user_profiles')
      .update({
        interaction_count: currentProfile.data.interactionCount + 1,
        last_interaction: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to increment interaction count: ${error.message}`);
    }

    return { 
      success: true, 
      data: this.mapRowToProfile(data) 
    };
  }

  /**
   * Gets all profiles with a specific relationship status
   */
  async getProfilesByRelationshipStatus(status: RelationshipStatus): Promise<DatabaseResult<UserProfile[]>> {
    try {
      const { data, error } = await this.client
        .from('user_profiles')
        .select('*')
        .eq('relationship_status', status);

      if (error) {
        return { success: false, error: `Failed to fetch profiles by status: ${error.message}` };
      }

      const profiles = data.map(row => this.mapRowToProfile(row));
      return { success: true, data: profiles };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Profile status query failed: ${message}` };
    }
  }

  /**
   * Gets profiles with romance score above a threshold
   */
  async getHighRomanceProfiles(threshold: number = 75): Promise<DatabaseResult<UserProfile[]>> {
    try {
      if (threshold < 0 || threshold > 100) {
        throw new ValidationError('Romance score threshold must be between 0 and 100');
      }

      const { data, error } = await this.client
        .from('user_profiles')
        .select('*')
        .gte('romance_score', threshold)
        .order('romance_score', { ascending: false });

      if (error) {
        return { success: false, error: `Failed to fetch high romance profiles: ${error.message}` };
      }

      const profiles = data.map(row => this.mapRowToProfile(row));
      return { success: true, data: profiles };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `High romance profile query failed: ${message}` };
    }
  }

  /**
   * Analyzes user interaction and updates profile accordingly with comprehensive error handling
   * This is a placeholder for the actual analysis logic that will be implemented later
   */
  async analyzeAndUpdateProfile(userId: string, analysis: InteractionAnalysis): Promise<DatabaseResult<UserProfile>> {
    const startTime = Date.now();
    
    if (!this.enableErrorHandling) {
      return this.analyzeAndUpdateProfileInternal(userId, analysis);
    }

    try {
      console.log(`👤 [Profile-Manager] Analyzing and updating profile for user ${userId} with vibe: ${analysis.vibeCheck}, romance indicator: ${analysis.romanceIndicator}`);
      
      const result = await this.executeWithTimeout(
        () => this.analyzeAndUpdateProfileInternal(userId, analysis),
        this.operationTimeoutMs,
        'profile_analysis_update'
      );
      
      const duration = Date.now() - startTime;
      
      if (result.success) {
        console.log(`✅ [Profile-Manager] Profile analysis and update completed successfully for user ${userId} in ${duration}ms`);
        
        // Log successful profile analysis update
        this.logger.logProfileOperation({
          type: 'update',
          userId,
          fieldsUpdated: ['vibeCheck', 'lastInteraction', 'romanceScore', 'relationshipStatus'],
          timestamp: new Date(),
          duration,
          success: true
        });
      } else {
        console.warn(`⚠️ [Profile-Manager] Profile analysis update returned failure for user ${userId}: ${result.error}`);
      }
      
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown profile analysis update error';
      console.error(`❌ [Profile-Manager] Profile analysis update failed for user ${userId}: ${errorMessage}`);
      
      // Log the error
      this.logger.logProfileOperation({
        type: 'update',
        userId,
        fieldsUpdated: ['vibeCheck', 'lastInteraction', 'romanceScore', 'relationshipStatus'],
        timestamp: new Date(),
        duration,
        success: false,
        error: errorMessage
      });
      
      // Use fallback service to handle the failure
      const updates: ProfileUpdate = {
        vibeCheck: analysis.vibeCheck,
        lastInteraction: new Date(),
      };
      
      return this.handleProfileUpdateFailure(userId, updates, error as Error);
    }
  }

  /**
   * Internal profile analysis and update method without error handling
   */
  private async analyzeAndUpdateProfileInternal(userId: string, analysis: InteractionAnalysis): Promise<DatabaseResult<UserProfile>> {
    validateUserId(userId);

    const updates: ProfileUpdate = {
      vibeCheck: analysis.vibeCheck,
      lastInteraction: new Date(),
    };

    // Apply romance score changes based on analysis
    if (analysis.romanceIndicator !== 0) {
      const currentProfile = await this.getProfileInternal(userId);
      if (currentProfile.success && currentProfile.data) {
        const newScore = Math.max(0, Math.min(100, 
          currentProfile.data.romanceScore + analysis.romanceIndicator
        ));
        updates.romanceScore = newScore;

        // Update relationship status based on romance score
        updates.relationshipStatus = this.determineRelationshipStatus(newScore);
      }
    }

    return await this.updateProfileInternal(userId, updates);
  }

  /**
   * Determines relationship status based on romance score
   */
  private determineRelationshipStatus(romanceScore: number): RelationshipStatus {
    if (romanceScore >= 90) return 'Boyfriend';
    if (romanceScore >= 75) return 'Crush';
    if (romanceScore >= 50) return 'Bestie';
    if (romanceScore >= 25) return 'Friend';
    return 'Stranger';
  }

  /**
   * Maps database row to UserProfile interface
   */
  private mapRowToProfile(row: any): UserProfile {
    return {
      userId: row.user_id,
      closenessLevel: row.closeness_level,
      romanceScore: row.romance_score,
      relationshipStatus: row.relationship_status as RelationshipStatus,
      vibeCheck: row.vibe_check,
      sarcasticTolerance: parseFloat(row.sarcastic_tolerance),
      interactionCount: row.interaction_count,
      lastInteraction: new Date(row.last_interaction),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  /**
   * Gets profile statistics for monitoring
   */
  async getProfileStats(): Promise<DatabaseResult<{
    totalProfiles: number;
    relationshipStatusCounts: Record<RelationshipStatus, number>;
    averageRomanceScore: number;
  }>> {
    try {
      const { data, error } = await this.client
        .from('user_profiles')
        .select('relationship_status, romance_score');

      if (error) {
        return { success: false, error: `Failed to fetch profile stats: ${error.message}` };
      }

      const stats = {
        totalProfiles: data.length,
        relationshipStatusCounts: {
          'Stranger': 0,
          'Friend': 0,
          'Bestie': 0,
          'Crush': 0,
          'Boyfriend': 0,
        } as Record<RelationshipStatus, number>,
        averageRomanceScore: 0,
      };

      let totalRomanceScore = 0;
      for (const row of data) {
        const typedRow = row as any;
        stats.relationshipStatusCounts[typedRow.relationship_status as RelationshipStatus]++;
        totalRomanceScore += typedRow.romance_score;
      }

      stats.averageRomanceScore = data.length > 0 ? totalRomanceScore / data.length : 0;

      return { success: true, data: stats };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error occurred';
      return { success: false, error: `Profile stats query failed: ${message}` };
    }
  }

  // ===== ERROR HANDLING AND FALLBACK METHODS =====

  /**
   * Handle profile creation failure with default profile fallback
   */
  private async handleProfileCreationFailure(userId: string, error: Error): Promise<DatabaseResult<UserProfile>> {
    console.error(`❌ [Profile-Manager] Handling profile creation failure for user ${userId}: ${error.message}`);
    
    const defaultProfile = await this.fallbackService.handleProfileCreationFailure(userId, error);
    
    return {
      success: true,
      data: defaultProfile
    };
  }

  /**
   * Handle profile retrieval failure with cached or default profile fallback
   */
  private async handleProfileRetrievalFailure(userId: string, error: Error): Promise<DatabaseResult<UserProfile>> {
    console.error(`❌ [Profile-Manager] Handling profile retrieval failure for user ${userId}: ${error.message}`);
    
    // Try to get cached profile first
    const cachedProfile = this.fallbackService.getCachedProfile(userId);
    
    if (cachedProfile) {
      console.log(`💾 [Profile-Manager] Using cached profile for user ${userId}`);
      return {
        success: true,
        data: cachedProfile
      };
    }
    
    // Fall back to creating a default profile
    const defaultProfile = await this.fallbackService.handleProfileCreationFailure(userId, error);
    
    return {
      success: true,
      data: defaultProfile
    };
  }

  /**
   * Handle profile update failure with cached data fallback
   */
  private async handleProfileUpdateFailure(userId: string, updates: ProfileUpdate, error: Error): Promise<DatabaseResult<UserProfile>> {
    console.error(`❌ [Profile-Manager] Handling profile update failure for user ${userId}: ${error.message}`);
    
    const updatedProfile = await this.fallbackService.handleProfileUpdateFailure(userId, updates, error);
    
    return {
      success: true,
      data: updatedProfile
    };
  }

  /**
   * Execute operation with timeout handling
   */
  private async executeWithTimeout<T>(
    operation: () => Promise<T>,
    timeoutMs: number,
    operationName: string
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        const timeoutError = new Error(`Operation timeout after ${timeoutMs}ms: ${operationName}`);
        console.error(`⏰ [Profile-Manager] ${timeoutError.message}`);
        
        // Handle timeout with fallback service
        this.fallbackService.handleDatabaseTimeout(operationName, timeoutMs);
        
        reject(timeoutError);
      }, timeoutMs);

      operation()
        .then(result => {
          clearTimeout(timeoutId);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timeoutId);
          reject(error);
        });
    });
  }

  /**
   * Handle database connection unavailability
   */
  handleDatabaseUnavailable(operation: string, context?: any): void {
    console.error(`❌ [Profile-Manager] Database unavailable for profile operation: ${operation}`);
    
    this.fallbackService.handleDatabaseUnavailable(`profile_${operation}`, context);
  }

  /**
   * Handle database operation timeout
   */
  handleDatabaseTimeout(operation: string, timeoutMs: number, context?: any): void {
    console.error(`⏰ [Profile-Manager] Database timeout for profile operation: ${operation} (${timeoutMs}ms)`);
    
    this.fallbackService.handleDatabaseTimeout(`profile_${operation}`, timeoutMs, context);
  }

  /**
   * Get cached profile for user (fallback data)
   */
  getCachedProfile(userId: string): UserProfile | undefined {
    return this.fallbackService.getCachedProfile(userId);
  }

  /**
   * Get fallback service statistics
   */
  getFallbackStats() {
    return this.fallbackService.getStats();
  }

  /**
   * Clear fallback caches
   */
  clearFallbackCaches(): void {
    this.fallbackService.clearCaches();
    console.log(`🧹 [Profile-Manager] Cleared fallback caches`);
  }

  /**
   * Enable or disable error handling
   */
  setErrorHandling(enabled: boolean): void {
    this.enableErrorHandling = enabled;
    console.log(`🔧 [Profile-Manager] Error handling ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Get error handling status
   */
  isErrorHandlingEnabled(): boolean {
    return this.enableErrorHandling;
  }

  /**
   * Set operation timeout
   */
  setOperationTimeout(timeoutMs: number): void {
    this.operationTimeoutMs = timeoutMs;
    console.log(`⏰ [Profile-Manager] Operation timeout set to ${timeoutMs}ms`);
  }

  /**
   * Get current operation timeout
   */
  getOperationTimeout(): number {
    return this.operationTimeoutMs;
  }

  /**
   * Execute profile operation with comprehensive error handling and circuit breaker protection
   */
  async executeWithProtection<T>(
    operation: () => Promise<T>,
    operationName: string,
    userId?: string
  ): Promise<T> {
    const context = {
      operation: `profile_${operationName}`,
      timestamp: new Date(),
      userId,
    };

    return globalDatabaseErrorHandler.executeWithProtection(
      operation,
      context,
      'profile-service'
    );
  }

  /**
   * Execute profile operation with graceful degradation
   */
  async executeWithGracefulDegradation<T>(
    primaryOperation: () => Promise<T>,
    fallbackOperation: () => Promise<T>,
    operationName: string,
    userId?: string
  ): Promise<T> {
    const context = {
      operation: `profile_${operationName}`,
      timestamp: new Date(),
      userId,
    };

    return globalDatabaseErrorHandler.executeWithGracefulDegradation(
      primaryOperation,
      fallbackOperation,
      context
    );
  }
}