/**
 * Impression Analyzer - Analyzes user interactions for profile updates
 * Implements the impression analysis system that runs every 10 messages
 */

import { 
  ImpressionAnalyzer, 
  ImpressionAnalysisData, 
  MessageForAnalysis 
} from './interfaces.js';
import { InteractionAnalysis, RelationshipStatus } from '../database/interfaces.js';
import { AIProcessor } from '../ai/processor.js';

export class UserImpressionAnalyzer implements ImpressionAnalyzer {
  private aiProcessor: AIProcessor;
  private userMessageCounts: Map<string, number> = new Map();
  private readonly ANALYSIS_TRIGGER_COUNT = 10;

  constructor(aiProcessor: AIProcessor) {
    this.aiProcessor = aiProcessor;
  }

  /**
   * Analyze user interactions and generate profile updates
   */
  async analyzeInteractions(data: ImpressionAnalysisData): Promise<InteractionAnalysis> {
    try {
      console.log(`🔍 Analyzing interactions for user ${data.userId} with ${data.messages.length} messages`);

      // Prepare analysis prompt
      const analysisPrompt = this.buildAnalysisPrompt(data);
      
      // Use AI to analyze the interactions
      const analysisResponse = await this.aiProcessor.generateResponse(analysisPrompt, {
        temperature: 0.7,
        maxTokens: 300,
      });

      // Parse the AI response into structured analysis
      const analysis = this.parseAnalysisResponse(analysisResponse, data);
      
      console.log(`✅ Analysis completed for user ${data.userId}: romance=${analysis.romanceIndicator}, vibe=${analysis.vibeCheck}`);
      
      return analysis;
    } catch (error) {
      console.error(`❌ Error analyzing interactions for user ${data.userId}:`, error);
      
      // Return fallback analysis
      return this.createFallbackAnalysis(data);
    }
  }

  /**
   * Determine if analysis should be triggered based on message count
   */
  shouldTriggerAnalysis(userId: string, messageCount: number): boolean {
    const currentCount = this.userMessageCounts.get(userId) || 0;
    const newCount = currentCount + messageCount;
    
    this.userMessageCounts.set(userId, newCount);
    
    if (newCount >= this.ANALYSIS_TRIGGER_COUNT) {
      // Reset counter and trigger analysis
      this.userMessageCounts.set(userId, 0);
      return true;
    }
    
    return false;
  }

  /**
   * Reset message count for a user (useful for testing or manual resets)
   */
  resetMessageCount(userId: string): void {
    this.userMessageCounts.set(userId, 0);
  }

  /**
   * Get current message count for a user
   */
  getMessageCount(userId: string): number {
    return this.userMessageCounts.get(userId) || 0;
  }

  private buildAnalysisPrompt(data: ImpressionAnalysisData): string {
    const { userId, messages, currentProfile } = data;
    
    // Build context about recent messages
    const messageContext = messages
      .slice(-10) // Last 10 messages
      .map(msg => `[${msg.timestamp.toISOString()}] ${msg.isMention ? '@Julia' : ''} ${msg.content}`)
      .join('\n');

    // Build current profile context
    const profileContext = `
Current Profile:
- Relationship Status: ${currentProfile.relationshipStatus}
- Romance Score: ${currentProfile.romanceScore}/100
- Closeness Level: ${currentProfile.closenessLevel}/10
- Vibe Check: ${currentProfile.vibeCheck}
- Sarcastic Tolerance: ${currentProfile.sarcasticTolerance}
- Interaction Count: ${currentProfile.interactionCount}
`;

    return `You are Julia, analyzing your recent interactions with a user to update their profile. Based on the conversation patterns, determine:

1. Romance Indicator: A number between -10 and +10 indicating how much their romance score should change
   - Positive for flirty, sweet, or romantic interactions
   - Negative for cold, rude, or dismissive interactions
   - Zero for neutral interactions

2. Vibe Check: A short phrase describing their current energy/mood (e.g., "flirty", "annoying", "sweet", "toxic", "funny")

3. Suggested Action: What Julia should do next
   - "None": Normal interaction
   - "Roast": They're being annoying, roast them
   - "Flirt": They're being sweet, flirt back
   - "DM_Slide": High romance, consider sliding into DMs

4. Memory Facts: Any new personal information to remember (max 3 facts)

${profileContext}

Recent Messages:
${messageContext}

Respond in this exact JSON format:
{
  "romanceIndicator": 0,
  "vibeCheck": "neutral",
  "suggestedAction": "None",
  "memoryFacts": []
}`;
  }

  private parseAnalysisResponse(response: string, data: ImpressionAnalysisData): InteractionAnalysis {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('No JSON found in response');
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      // Validate and sanitize the response
      return {
        romanceIndicator: this.clampNumber(parsed.romanceIndicator || 0, -10, 10),
        vibeCheck: this.sanitizeString(parsed.vibeCheck || 'neutral', 50),
        suggestedAction: this.validateSuggestedAction(parsed.suggestedAction),
        memoryFacts: this.sanitizeMemoryFacts(parsed.memoryFacts || []),
      };
    } catch (error) {
      console.error('❌ Error parsing analysis response:', error);
      console.log('Raw response:', response);
      
      return this.createFallbackAnalysis(data);
    }
  }

  private createFallbackAnalysis(data: ImpressionAnalysisData): InteractionAnalysis {
    // Create a basic analysis based on simple heuristics
    const messages = data.messages;
    const mentionCount = messages.filter(m => m.isMention).length;
    const totalLength = messages.reduce((sum, m) => sum + m.content.length, 0);
    const avgLength = totalLength / messages.length;

    let romanceIndicator = 0;
    let vibeCheck = 'neutral';
    let suggestedAction: 'None' | 'Roast' | 'Flirt' | 'DM_Slide' = 'None';

    // Simple heuristics
    if (mentionCount > 3) {
      romanceIndicator += 2; // They're engaging a lot
      vibeCheck = 'engaged';
    }

    if (avgLength > 100) {
      romanceIndicator += 1; // Longer messages show interest
    }

    // Check for positive/negative keywords
    const allText = messages.map(m => m.content.toLowerCase()).join(' ');
    const positiveWords = ['love', 'like', 'cute', 'sweet', 'funny', 'amazing', 'beautiful'];
    const negativeWords = ['hate', 'annoying', 'stupid', 'boring', 'shut up', 'stop'];

    const positiveCount = positiveWords.filter(word => allText.includes(word)).length;
    const negativeCount = negativeWords.filter(word => allText.includes(word)).length;

    if (positiveCount > negativeCount) {
      romanceIndicator += positiveCount;
      vibeCheck = 'positive';
      if (data.currentProfile.romanceScore > 75) {
        suggestedAction = 'Flirt';
      }
    } else if (negativeCount > positiveCount) {
      romanceIndicator -= negativeCount;
      vibeCheck = 'negative';
      suggestedAction = 'Roast';
    }

    return {
      romanceIndicator: this.clampNumber(romanceIndicator, -10, 10),
      vibeCheck,
      suggestedAction,
      memoryFacts: [], // No memory extraction in fallback
    };
  }

  private clampNumber(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  private sanitizeString(value: string, maxLength: number): string {
    if (typeof value !== 'string') return 'neutral';
    return value.substring(0, maxLength).trim();
  }

  private validateSuggestedAction(action: any): 'None' | 'Roast' | 'Flirt' | 'DM_Slide' {
    const validActions = ['None', 'Roast', 'Flirt', 'DM_Slide'];
    return validActions.includes(action) ? action : 'None';
  }

  private sanitizeMemoryFacts(facts: any[]): string[] {
    if (!Array.isArray(facts)) return [];
    
    return facts
      .filter(fact => typeof fact === 'string')
      .map(fact => fact.substring(0, 200).trim())
      .filter(fact => fact.length > 0)
      .slice(0, 3); // Max 3 facts
  }

  /**
   * Get statistics about impression analysis
   */
  getStats(): {
    totalUsers: number;
    usersNearAnalysis: Array<{ userId: string; messageCount: number }>;
  } {
    const usersNearAnalysis = Array.from(this.userMessageCounts.entries())
      .filter(([_, count]) => count >= this.ANALYSIS_TRIGGER_COUNT - 3)
      .map(([userId, messageCount]) => ({ userId, messageCount }))
      .sort((a, b) => b.messageCount - a.messageCount);

    return {
      totalUsers: this.userMessageCounts.size,
      usersNearAnalysis,
    };
  }
}