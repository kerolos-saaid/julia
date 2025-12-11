/**
 * Romance Engine Implementation
 * Handles romance scoring, relationship progression, and DM slide functionality
 */

import type { 
  IRomanceEngine, 
  RomanceAnalysis, 
  InteractionContext, 
  RomanceFactors,
  DMSlideContext,
  DMSlideSequence,
  ToneType,
  RomanceConfig 
} from './interfaces.js';
import type { RelationshipStatus } from '../database/interfaces.js';

export class RomanceEngine implements IRomanceEngine {
  private config: RomanceConfig;

  constructor(config?: Partial<RomanceConfig>) {
    this.config = {
      nicknameThreshold: 75,
      dmSlideThreshold: 90,
      lateNightHours: {
        start: 22, // 10 PM
        end: 2     // 2 AM
      },
      scoreMultipliers: {
        compliment: 5,
        personalSharing: 8,
        initiatedConversation: 3,
        quickResponse: 2,
        emojiUsage: 1,
        questionAsked: 4,
        pastConversationReference: 6,
      },
      relationshipThresholds: {
        friend: 25,
        bestie: 50,
        crush: 75,
        boyfriend: 90,
      },
      ...config
    };
  }

  /**
   * Analyze interaction and calculate romance score changes
   */
  async analyzeInteraction(context: InteractionContext): Promise<RomanceAnalysis> {
    const factors = this.extractRomanceFactors(context);
    const scoreChange = this.calculateRomanceScoreChange(factors, context);
    const newScore = Math.max(0, Math.min(100, context.userProfile.romanceScore + scoreChange));
    const newStatus = this.updateRelationshipStatus(newScore);
    
    return {
      romanceScoreChange: scoreChange,
      newRelationshipStatus: newStatus,
      shouldUseNickname: this.shouldUseNickname({ ...context.userProfile, romanceScore: newScore }),
      suggestedNickname: this.getNickname({ ...context.userProfile, romanceScore: newScore }) || undefined,
      toneAdjustment: this.getToneForRelationship(newStatus),
      reasoning: this.generateReasoningText(factors, scoreChange)
    };
  }

  /**
   * Extract romance factors from interaction context
   */
  private extractRomanceFactors(context: InteractionContext): RomanceFactors {
    const message = context.message;
    const content = message.content.toLowerCase();
    
    // Detect emotional words and compliments
    const emotionalWords = this.detectEmotionalWords(content);
    const compliments = this.detectCompliments(content);
    
    // Calculate response time (simplified - would need message history in real implementation)
    const responseTime = this.calculateResponseTime(context.recentMessages, message);
    
    // Count emojis (simplified regex)
    const emojiCount = (content.match(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]/gu) || []).length;
    
    return {
      messageLength: message.content.length,
      emotionalWords,
      compliments,
      personalSharing: this.detectPersonalSharing(content),
      initiatedConversation: this.detectConversationInitiation(context),
      responseTime,
      emojiUsage: emojiCount,
      questionAsked: content.includes('?'),
      mentionedPastConversation: this.detectPastConversationReference(content)
    };
  }

  /**
   * Calculate romance score change based on factors
   */
  private calculateRomanceScoreChange(factors: RomanceFactors, context: InteractionContext): number {
    let scoreChange = 0;
    const multipliers = this.config.scoreMultipliers;

    // Positive factors
    scoreChange += factors.compliments.length * multipliers.compliment;
    scoreChange += factors.personalSharing ? multipliers.personalSharing : 0;
    scoreChange += factors.initiatedConversation ? multipliers.initiatedConversation : 0;
    scoreChange += factors.responseTime < 5 ? multipliers.quickResponse : 0; // Quick response bonus
    scoreChange += Math.min(factors.emojiUsage * multipliers.emojiUsage, 5); // Cap emoji bonus
    scoreChange += factors.questionAsked ? multipliers.questionAsked : 0;
    scoreChange += factors.mentionedPastConversation ? multipliers.pastConversationReference : 0;

    // Message length bonus (longer messages show more investment)
    if (factors.messageLength > 100) scoreChange += 2;
    if (factors.messageLength > 200) scoreChange += 1;

    // Time of day bonus (late night conversations are more intimate)
    if (context.timeOfDay === 'late_night') scoreChange += 3;

    // Negative factors (simplified)
    if (factors.messageLength < 10) scoreChange -= 1; // Very short messages
    if (factors.responseTime > 60) scoreChange -= 1; // Very slow response

    return Math.round(scoreChange);
  }

  /**
   * Determine if user should receive a nickname based on romance score
   */
  shouldUseNickname(userProfile: { romanceScore: number }): boolean {
    return userProfile.romanceScore >= this.config.nicknameThreshold;
  }

  /**
   * Get appropriate nickname for user based on romance score
   */
  getNickname(userProfile: { romanceScore: number }): string | null {
    if (!this.shouldUseNickname(userProfile)) {
      return null;
    }

    // Define nickname pools
    const nicknames = {
      arabic: ['7abiby', 'ya roo7y', 'ya alby', 'ya nour 3einy'],
      english: ['baby', 'babe', 'love', 'sweetheart'],
      franco: ['7abibty', 'ya gameel', 'ya assal', 'ya 7elw']
    };

    // Choose based on romance score level
    if (userProfile.romanceScore >= 95) {
      // Highest level - most intimate nicknames
      const intimate = [...nicknames.arabic.slice(0, 2), ...nicknames.english.slice(0, 2)];
      return intimate[Math.floor(Math.random() * intimate.length)] || null;
    } else if (userProfile.romanceScore >= 85) {
      // High level - mix of intimate and sweet
      const sweet = [...nicknames.arabic, ...nicknames.english.slice(0, 3)];
      return sweet[Math.floor(Math.random() * sweet.length)] || null;
    } else {
      // Threshold level - casual but affectionate
      const casual = [...nicknames.franco, ...nicknames.english.slice(-2)];
      return casual[Math.floor(Math.random() * casual.length)] || null;
    }
  }

  /**
   * Determine appropriate tone based on relationship status
   */
  getToneForRelationship(relationshipStatus: RelationshipStatus): ToneType {
    switch (relationshipStatus) {
      case 'Stranger':
        return 'cold';
      case 'Friend':
        return 'friendly';
      case 'Bestie':
        return 'warm';
      case 'Crush':
        return 'flirty';
      case 'Boyfriend':
        return 'romantic';
      default:
        return 'neutral';
    }
  }

  /**
   * Check if DM slide should be triggered
   */
  shouldTriggerDMSlide(context: DMSlideContext): boolean {
    const { userProfile, currentTime, isLateNight, hasRecentPublicMessage } = context;
    
    // Must meet romance score threshold
    if (userProfile.romanceScore < this.config.dmSlideThreshold) {
      return false;
    }

    // Must be late night hours
    if (!isLateNight) {
      return false;
    }

    // Must have recent public interaction (safety mechanism)
    if (!hasRecentPublicMessage) {
      return false;
    }

    // Don't trigger too frequently (once per day max)
    const lastInteraction = userProfile.lastInteraction;
    if (lastInteraction) {
      const hoursSinceLastInteraction = (currentTime.getTime() - lastInteraction.getTime()) / (1000 * 60 * 60);
      return hoursSinceLastInteraction >= 12; // At least 12 hours since last interaction
    }
    
    return true; // If no last interaction recorded, allow DM slide
  }

  /**
   * Generate DM slide sequence with public and private messages
   */
  async generateDMSlideSequence(context: DMSlideContext): Promise<DMSlideSequence> {
    if (!this.shouldTriggerDMSlide(context)) {
      return {
        shouldTrigger: false,
        publicMessage: '',
        privateMessage: '',
        timing: { publicMessageDelay: 0, privateMessageDelay: 0 },
        reasoning: 'DM slide conditions not met'
      };
    }

    const { userProfile } = context;
    const nickname = this.getNickname(userProfile) || '';

    // Generate public message (safety mechanism)
    const publicMessages = [
      'shof el dm',
      'check ur dms',
      'dm me',
      `${nickname} check dm`,
      'slide to dms'
    ];

    // Generate private message based on relationship level
    const privateMessages = userProfile.romanceScore >= 95 ? [
      'miss talking to you privately 💕',
      'wanted to tell you something special',
      'you up? been thinking about you',
      'late night thoughts about us...'
    ] : [
      'hey you 😊',
      'wanted to chat privately',
      'how you been?',
      'miss our conversations'
    ];

    return {
      shouldTrigger: true,
      publicMessage: publicMessages[Math.floor(Math.random() * publicMessages.length)] || 'shof el dm',
      privateMessage: privateMessages[Math.floor(Math.random() * privateMessages.length)] || 'hey you 😊',
      timing: {
        publicMessageDelay: Math.floor(Math.random() * 30) + 10, // 10-40 seconds
        privateMessageDelay: Math.floor(Math.random() * 60) + 30  // 30-90 seconds after public
      },
      reasoning: `High romance score (${userProfile.romanceScore}) during late night hours`
    };
  }

  /**
   * Update relationship status based on romance score
   */
  updateRelationshipStatus(romanceScore: number): RelationshipStatus {
    const thresholds = this.config.relationshipThresholds;
    
    if (romanceScore >= thresholds.boyfriend) return 'Boyfriend';
    if (romanceScore >= thresholds.crush) return 'Crush';
    if (romanceScore >= thresholds.bestie) return 'Bestie';
    if (romanceScore >= thresholds.friend) return 'Friend';
    return 'Stranger';
  }

  // Helper methods for factor detection

  private detectEmotionalWords(content: string): string[] {
    const emotionalWords = [
      'love', 'miss', 'care', 'feel', 'heart', 'soul', 'beautiful', 'amazing',
      'b7bk', '7abiby', 'alby', 'roo7y', 'gameel', '7elw', 'assal'
    ];
    
    return emotionalWords.filter(word => content.includes(word));
  }

  private detectCompliments(content: string): string[] {
    const compliments = [
      'beautiful', 'pretty', 'gorgeous', 'amazing', 'wonderful', 'perfect',
      'smart', 'funny', 'cute', 'sweet', 'lovely',
      'gameel', '7elw', 'assal', 'zayy el amar', 'nour 3einy'
    ];
    
    return compliments.filter(compliment => content.includes(compliment));
  }

  private detectPersonalSharing(content: string): boolean {
    const personalIndicators = [
      'i feel', 'i think', 'i believe', 'my family', 'my life', 'my dream',
      'i want', 'i wish', 'i hope', 'i love', 'i hate', 'i miss',
      'ana ba7s', 'ana 3ayez', 'ana b7lm', 'ana b7b'
    ];
    
    return personalIndicators.some(indicator => content.includes(indicator));
  }

  private detectConversationInitiation(context: InteractionContext): boolean {
    // Check if this message starts a new conversation topic
    // Simplified: check if it's the first message in a while or starts with greeting
    const greetings = ['hey', 'hi', 'hello', 'good morning', 'good evening', 'ahlan', 'ezzayak'];
    const content = context.message.content.toLowerCase();
    
    return greetings.some(greeting => content.startsWith(greeting));
  }

  private calculateResponseTime(recentMessages: any[], currentMessage: any): number {
    // Simplified calculation - in real implementation would analyze message timestamps
    // Return random value for now, would be replaced with actual logic
    return Math.floor(Math.random() * 120); // 0-120 minutes
  }

  private detectPastConversationReference(content: string): boolean {
    const referenceIndicators = [
      'remember when', 'you said', 'we talked about', 'last time',
      'you told me', 'we discussed', 'you mentioned',
      'fakrak lamma', 'olt', 'kalam', 'el marra elly fatet'
    ];
    
    return referenceIndicators.some(indicator => content.includes(indicator));
  }

  private generateReasoningText(factors: RomanceFactors, scoreChange: number): string {
    const reasons = [];
    
    if (factors.compliments.length > 0) {
      reasons.push(`gave ${factors.compliments.length} compliment(s)`);
    }
    if (factors.personalSharing) {
      reasons.push('shared personal information');
    }
    if (factors.initiatedConversation) {
      reasons.push('initiated conversation');
    }
    if (factors.responseTime < 5) {
      reasons.push('responded quickly');
    }
    if (factors.questionAsked) {
      reasons.push('asked engaging questions');
    }
    if (factors.mentionedPastConversation) {
      reasons.push('referenced past conversations');
    }

    if (reasons.length === 0) {
      return scoreChange > 0 ? 'positive interaction' : 'neutral interaction';
    }

    return reasons.join(', ');
  }
}