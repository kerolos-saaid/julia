/**
 * Validation functions for user profile data integrity
 * Ensures all data meets the requirements before database operations
 */

import { UserProfile, ProfileUpdate, RelationshipStatus, Memory, ChannelState } from './interfaces.js';

export class ValidationError extends Error {
  constructor(message: string, public field?: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

/**
 * Validates a complete UserProfile object
 */
export function validateUserProfile(profile: UserProfile): void {
  validateUserId(profile.userId);
  validateClosenessLevel(profile.closenessLevel);
  validateRomanceScore(profile.romanceScore);
  validateRelationshipStatus(profile.relationshipStatus);
  validateVibeCheck(profile.vibeCheck);
  validateSarcasticTolerance(profile.sarcasticTolerance);
  validateInteractionCount(profile.interactionCount);
  validateDate(profile.lastInteraction, 'lastInteraction');
  validateDate(profile.createdAt, 'createdAt');
  validateDate(profile.updatedAt, 'updatedAt');
}

/**
 * Validates a ProfileUpdate object (partial updates)
 */
export function validateProfileUpdate(update: ProfileUpdate): void {
  if (update.closenessLevel !== undefined) {
    validateClosenessLevel(update.closenessLevel);
  }
  if (update.romanceScore !== undefined) {
    validateRomanceScore(update.romanceScore);
  }
  if (update.relationshipStatus !== undefined) {
    validateRelationshipStatus(update.relationshipStatus);
  }
  if (update.vibeCheck !== undefined) {
    validateVibeCheck(update.vibeCheck);
  }
  if (update.sarcasticTolerance !== undefined) {
    validateSarcasticTolerance(update.sarcasticTolerance);
  }
  if (update.interactionCount !== undefined) {
    validateInteractionCount(update.interactionCount);
  }
  if (update.lastInteraction !== undefined) {
    validateDate(update.lastInteraction, 'lastInteraction');
  }
}

/**
 * Validates a Memory object
 */
export function validateMemory(memory: Partial<Memory>): void {
  if (memory.userId) {
    validateUserId(memory.userId);
  }
  if (memory.content !== undefined) {
    validateMemoryContent(memory.content);
  }
  if (memory.keywords !== undefined) {
    validateKeywords(memory.keywords);
  }
  if (memory.embedding !== undefined) {
    validateEmbedding(memory.embedding);
  }
}

/**
 * Validates a ChannelState object
 */
export function validateChannelState(channelState: Partial<ChannelState>): void {
  if (channelState.channelId) {
    validateChannelId(channelState.channelId);
  }
  if (channelState.lastMessageTime !== undefined) {
    validateDate(channelState.lastMessageTime, 'lastMessageTime');
  }
  if (channelState.silenceDuration !== undefined) {
    validateSilenceDuration(channelState.silenceDuration);
  }
}

// Individual field validators

export function validateUserId(userId: string): void {
  if (!userId || typeof userId !== 'string') {
    throw new ValidationError('User ID must be a non-empty string', 'userId');
  }
  if (userId.length < 17 || userId.length > 20) {
    throw new ValidationError('User ID must be between 17-20 characters (Discord snowflake)', 'userId');
  }
  if (!/^\d+$/.test(userId)) {
    throw new ValidationError('User ID must contain only digits', 'userId');
  }
}

export function validateChannelId(channelId: string): void {
  if (!channelId || typeof channelId !== 'string') {
    throw new ValidationError('Channel ID must be a non-empty string', 'channelId');
  }
  if (channelId.length < 17 || channelId.length > 20) {
    throw new ValidationError('Channel ID must be between 17-20 characters (Discord snowflake)', 'channelId');
  }
  if (!/^\d+$/.test(channelId)) {
    throw new ValidationError('Channel ID must contain only digits', 'channelId');
  }
}

export function validateClosenessLevel(level: number): void {
  if (typeof level !== 'number' || !Number.isInteger(level)) {
    throw new ValidationError('Closeness level must be an integer', 'closenessLevel');
  }
  if (level < 1 || level > 10) {
    throw new ValidationError('Closeness level must be between 1 and 10', 'closenessLevel');
  }
}

export function validateRomanceScore(score: number): void {
  if (typeof score !== 'number' || !Number.isInteger(score)) {
    throw new ValidationError('Romance score must be an integer', 'romanceScore');
  }
  if (score < 0 || score > 100) {
    throw new ValidationError('Romance score must be between 0 and 100', 'romanceScore');
  }
}

export function validateRelationshipStatus(status: RelationshipStatus): void {
  const validStatuses: RelationshipStatus[] = ['Stranger', 'Friend', 'Bestie', 'Crush', 'Boyfriend'];
  if (!validStatuses.includes(status)) {
    throw new ValidationError(
      `Relationship status must be one of: ${validStatuses.join(', ')}`,
      'relationshipStatus'
    );
  }
}

export function validateVibeCheck(vibe: string): void {
  if (typeof vibe !== 'string') {
    throw new ValidationError('Vibe check must be a string', 'vibeCheck');
  }
  if (vibe.length > 50) {
    throw new ValidationError('Vibe check must be 50 characters or less', 'vibeCheck');
  }
}

export function validateSarcasticTolerance(tolerance: number): void {
  if (typeof tolerance !== 'number') {
    throw new ValidationError('Sarcastic tolerance must be a number', 'sarcasticTolerance');
  }
  if (tolerance < 0 || tolerance > 1) {
    throw new ValidationError('Sarcastic tolerance must be between 0.0 and 1.0', 'sarcasticTolerance');
  }
}

export function validateInteractionCount(count: number): void {
  if (typeof count !== 'number' || !Number.isInteger(count)) {
    throw new ValidationError('Interaction count must be an integer', 'interactionCount');
  }
  if (count < 0) {
    throw new ValidationError('Interaction count must be non-negative', 'interactionCount');
  }
}

export function validateDate(date: Date, fieldName: string): void {
  if (!(date instanceof Date)) {
    throw new ValidationError(`${fieldName} must be a Date object`, fieldName);
  }
  if (isNaN(date.getTime())) {
    throw new ValidationError(`${fieldName} must be a valid date`, fieldName);
  }
}

export function validateMemoryContent(content: string): void {
  if (typeof content !== 'string') {
    throw new ValidationError('Memory content must be a string', 'content');
  }
  if (content.trim().length === 0) {
    throw new ValidationError('Memory content cannot be empty', 'content');
  }
  if (content.length > 2000) {
    throw new ValidationError('Memory content must be 2000 characters or less', 'content');
  }
}

export function validateKeywords(keywords: string[]): void {
  if (!Array.isArray(keywords)) {
    throw new ValidationError('Keywords must be an array', 'keywords');
  }
  if (keywords.length === 0) {
    throw new ValidationError('Keywords array cannot be empty', 'keywords');
  }
  for (const keyword of keywords) {
    if (typeof keyword !== 'string' || keyword.trim().length === 0) {
      throw new ValidationError('All keywords must be non-empty strings', 'keywords');
    }
  }
}

export function validateEmbedding(embedding: number[]): void {
  if (!Array.isArray(embedding)) {
    throw new ValidationError('Embedding must be an array', 'embedding');
  }
  if (embedding.length === 0) {
    throw new ValidationError('Embedding array cannot be empty', 'embedding');
  }
  for (const value of embedding) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new ValidationError('All embedding values must be finite numbers', 'embedding');
    }
  }
}

export function validateSilenceDuration(duration: number): void {
  if (typeof duration !== 'number' || !Number.isInteger(duration)) {
    throw new ValidationError('Silence duration must be an integer', 'silenceDuration');
  }
  if (duration < 0) {
    throw new ValidationError('Silence duration must be non-negative', 'silenceDuration');
  }
}

/**
 * Sanitizes user input to prevent injection attacks and normalize data
 */
export function sanitizeUserInput(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }
  
  return input
    .trim()
    .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
    .substring(0, 2000); // Limit length
}

/**
 * Creates a default UserProfile with safe initial values
 */
export function createDefaultProfile(userId: string): UserProfile {
  validateUserId(userId);
  
  const now = new Date();
  return {
    userId,
    closenessLevel: 1,
    romanceScore: 0,
    relationshipStatus: 'Stranger',
    vibeCheck: 'neutral',
    sarcasticTolerance: 0.5,
    interactionCount: 0,
    lastInteraction: now,
    createdAt: now,
    updatedAt: now,
  };
}