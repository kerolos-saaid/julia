/**
 * Romance Engine Interfaces
 * Defines types and interfaces for relationship management and romance scoring
 */

import type { RelationshipStatus, UserProfile } from '../database/interfaces.js';
import type { DiscordMessage } from '../discord/interfaces.js';

export interface RomanceAnalysis {
  romanceScoreChange: number;
  newRelationshipStatus: RelationshipStatus;
  shouldUseNickname: boolean;
  suggestedNickname?: string;
  toneAdjustment: ToneType;
  reasoning: string;
}

export interface InteractionContext {
  message: DiscordMessage;
  userProfile: UserProfile;
  recentMessages: DiscordMessage[];
  timeOfDay: 'morning' | 'afternoon' | 'evening' | 'late_night';
  isWeekend: boolean;
}

export interface RomanceFactors {
  messageLength: number;
  emotionalWords: string[];
  compliments: string[];
  personalSharing: boolean;
  initiatedConversation: boolean;
  responseTime: number; // in minutes
  emojiUsage: number;
  questionAsked: boolean;
  mentionedPastConversation: boolean;
}

export interface DMSlideContext {
  userProfile: UserProfile;
  currentTime: Date;
  lastPublicInteraction: Date;
  isLateNight: boolean;
  hasRecentPublicMessage: boolean;
}

export interface DMSlideSequence {
  shouldTrigger: boolean;
  publicMessage: string;
  privateMessage: string;
  timing: {
    publicMessageDelay: number; // seconds
    privateMessageDelay: number; // seconds after public
  };
  reasoning: string;
}

export type ToneType = 'cold' | 'neutral' | 'friendly' | 'warm' | 'flirty' | 'romantic';

export interface NicknameConfig {
  romanceThreshold: number;
  nicknames: {
    arabic: string[];
    english: string[];
    franco: string[];
  };
}

export interface IRomanceEngine {
  /**
   * Analyze interaction and calculate romance score changes
   */
  analyzeInteraction(context: InteractionContext): Promise<RomanceAnalysis>;
  
  /**
   * Determine if user should receive a nickname based on romance score
   */
  shouldUseNickname(userProfile: UserProfile): boolean;
  
  /**
   * Get appropriate nickname for user based on romance score and preferences
   */
  getNickname(userProfile: UserProfile): string | null;
  
  /**
   * Determine appropriate tone based on relationship status
   */
  getToneForRelationship(relationshipStatus: RelationshipStatus): ToneType;
  
  /**
   * Check if DM slide should be triggered
   */
  shouldTriggerDMSlide(context: DMSlideContext): boolean;
  
  /**
   * Generate DM slide sequence with public and private messages
   */
  generateDMSlideSequence(context: DMSlideContext): Promise<DMSlideSequence>;
  
  /**
   * Update relationship status based on romance score
   */
  updateRelationshipStatus(romanceScore: number): RelationshipStatus;
}

export interface RomanceConfig {
  nicknameThreshold: number;
  dmSlideThreshold: number;
  lateNightHours: {
    start: number; // 22 for 10 PM
    end: number;   // 2 for 2 AM
  };
  scoreMultipliers: {
    compliment: number;
    personalSharing: number;
    initiatedConversation: number;
    quickResponse: number;
    emojiUsage: number;
    questionAsked: number;
    pastConversationReference: number;
  };
  relationshipThresholds: {
    friend: number;
    bestie: number;
    crush: number;
    boyfriend: number;
  };
}