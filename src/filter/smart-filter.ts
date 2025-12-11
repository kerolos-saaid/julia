/**
 * Smart Filter Engine Implementation
 * Main orchestrator for local message filtering and probability-based response decisions
 */

import type {
  ISmartFilter,
  SmartFilterConfig,
  MessageAnalysis,
  EntropyCalculation,
  FilterStats,
  MessageContext,
  ConversationContext,
  ReplyAnalysis,
  ChannelMessage
} from './interfaces.js';
import { ProbabilityGateImpl } from './probability-gate.js';
import { KeywordDetectorImpl } from './keyword-detector.js';
import { SpamDetectorImpl } from './spam-detector.js';
import { getJuliaNameKeywords, containsJuliaName } from './factory.js';

export class SmartFilter implements ISmartFilter {
  private config: SmartFilterConfig;
  private probabilityGate: ProbabilityGateImpl;
  private keywordDetector: KeywordDetectorImpl;
  private spamDetector: SpamDetectorImpl;
  private stats: FilterStats;
  private keywordResponses: number;
  private baselineResponses: number;

  // New context tracking
  private juliaMessageHistory: Map<string, ChannelMessage[]> = new Map(); // channelId -> Julia's messages
  private conversationContexts: Map<string, ConversationContext> = new Map(); // channelId -> context

  constructor(config: SmartFilterConfig) {
    this.config = config;
    this.probabilityGate = new ProbabilityGateImpl(config);
    this.keywordDetector = new KeywordDetectorImpl(config.triggerKeywords);
    this.spamDetector = new SpamDetectorImpl(config.spamThreshold, config.entropyWindow);

    this.stats = {
      totalMessages: 0,
      keywordMessages: 0,
      baselineMessages: 0,
      spamMessages: 0,
      responsesTriggered: 0,
      apiCallsSaved: 0,
      keywordHitRate: 0,
      baselineHitRate: 0
    };

    this.keywordResponses = 0;
    this.baselineResponses = 0;
  }

  /**
   * Analyze message and determine if response should be generated
   */
  async analyzeMessage(message: string, channelId: string, isMentioned: boolean, messageContext?: MessageContext): Promise<MessageAnalysis> {
    const timestamp = new Date();

    // Add message to spam detection
    this.spamDetector.addMessage(channelId, timestamp);

    // Update statistics
    this.stats.totalMessages++;

    // Check for spam first
    const entropy = this.calculateEntropy(channelId);
    if (entropy.isSpam) {
      this.stats.spamMessages++;
      return {
        hasKeywords: false,
        detectedKeywords: [],
        hasNameMention: false,
        detectedNameVariations: [],
        isSpam: true,
        entropy: entropy.messagesPerMinute,
        shouldRespond: false,
        probability: 0,
        timestamp
      };
    }

    // Detect keywords
    const detectedKeywords = this.extractKeywords(message);
    const hasKeywords = detectedKeywords.length > 0;

    // Detect name mentions
    const hasNameMention = containsJuliaName(message);
    const detectedNameVariations = this.extractNameMentions(message);

    // Analyze conversation context and replies to Julia
    const conversationContext = this.getConversationContext(channelId);
    let replyAnalysis: ReplyAnalysis | undefined;
    let isReplyToJulia = false;

    if (messageContext) {
      replyAnalysis = await this.analyzeReplyToJulia(message, channelId, messageContext.authorId);
      isReplyToJulia = replyAnalysis.isDirectReply || replyAnalysis.isContextualReply || replyAnalysis.isAddressingJulia;

      // Update conversation context
      this.updateConversationContext(channelId, messageContext, isReplyToJulia);
    }

    // Update keyword statistics
    if (hasKeywords) {
      this.stats.keywordMessages++;
    } else {
      this.stats.baselineMessages++;
    }

    // For direct mentions (@Julia), name mentions, or replies to Julia, always respond (bypass probability gate)
    if (isMentioned || hasNameMention || isReplyToJulia) {
      this.stats.responsesTriggered++;

      let probability = 1.0; // Default 100%
      let responseReason = 'mention';

      if (isMentioned) {
        responseReason = 'direct mention';
      } else if (hasNameMention) {
        responseReason = 'name mention';
      } else if (isReplyToJulia && replyAnalysis) {
        responseReason = `reply to Julia (${replyAnalysis.confidenceScore.toFixed(2)} confidence)`;
        probability = Math.max(0.7, replyAnalysis.confidenceScore); // At least 70% for replies
      }

      console.log(`🎯 Auto-responding due to ${responseReason}`);

      return {
        hasKeywords,
        detectedKeywords,
        hasNameMention,
        detectedNameVariations,
        isSpam: false,
        entropy: entropy.messagesPerMinute,
        shouldRespond: true,
        probability,
        timestamp,
        isReplyToJulia,
        conversationContext,
        replyAnalysis
      };
    }

    // Apply probability gate for non-mentions
    const probability = this.probabilityGate.getProbability(hasKeywords);
    const shouldRespond = this.probabilityGate.shouldRespond(hasKeywords);

    if (shouldRespond) {
      this.stats.responsesTriggered++;
      if (hasKeywords) {
        this.keywordResponses++;
      } else {
        this.baselineResponses++;
      }
    } else {
      this.stats.apiCallsSaved++;
    }

    // Update hit rates
    this.updateHitRates();

    return {
      hasKeywords,
      detectedKeywords,
      hasNameMention,
      detectedNameVariations,
      isSpam: false,
      entropy: entropy.messagesPerMinute,
      shouldRespond,
      probability,
      timestamp,
      isReplyToJulia,
      conversationContext,
      replyAnalysis
    };
  }

  /**
   * Extract keywords from message
   */
  extractKeywords(message: string): string[] {
    return this.keywordDetector.detectKeywords(message);
  }

  /**
   * Extract Julia's name variations mentioned in the message
   */
  extractNameMentions(message: string): string[] {
    const lowerMessage = message.toLowerCase();
    const juliaNames = getJuliaNameKeywords();

    return juliaNames.filter(name =>
      lowerMessage.includes(name.toLowerCase())
    );
  }

  /**
   * Calculate entropy for spam detection
   */
  calculateEntropy(channelId: string): EntropyCalculation {
    return this.spamDetector.calculateEntropy(channelId);
  }

  /**
   * Check if message should trigger response (main entry point)
   */
  async shouldRespond(message: string, channelId: string, isMentioned: boolean, messageContext?: MessageContext): Promise<boolean> {
    const analysis = await this.analyzeMessage(message, channelId, isMentioned, messageContext);
    return analysis.shouldRespond;
  }

  /**
   * Update filter configuration
   */
  updateConfig(config: Partial<SmartFilterConfig>): void {
    this.config = { ...this.config, ...config };

    // Update components with new configuration
    if (config.keywordProbability !== undefined || config.baselineProbability !== undefined) {
      this.probabilityGate.updateProbabilities(
        config.keywordProbability ?? this.config.keywordProbability,
        config.baselineProbability ?? this.config.baselineProbability
      );
    }

    if (config.triggerKeywords !== undefined) {
      this.keywordDetector.clearKeywords();
      this.keywordDetector.addKeywords(config.triggerKeywords);
    }

    if (config.spamThreshold !== undefined || config.entropyWindow !== undefined) {
      this.spamDetector.updateConfig(
        config.spamThreshold ?? this.config.spamThreshold,
        config.entropyWindow ?? this.config.entropyWindow
      );
    }

    if (config.randomSeed !== undefined) {
      this.probabilityGate.resetSeed(config.randomSeed);
    }
  }

  /**
   * Get current filter statistics
   */
  getStats(): FilterStats {
    return { ...this.stats };
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    this.stats = {
      totalMessages: 0,
      keywordMessages: 0,
      baselineMessages: 0,
      spamMessages: 0,
      responsesTriggered: 0,
      apiCallsSaved: 0,
      keywordHitRate: 0,
      baselineHitRate: 0
    };
    this.keywordResponses = 0;
    this.baselineResponses = 0;
  }

  /**
   * Update hit rates based on current statistics
   */
  private updateHitRates(): void {
    if (this.stats.keywordMessages > 0) {
      this.stats.keywordHitRate = this.keywordResponses / this.stats.keywordMessages;
    }

    if (this.stats.baselineMessages > 0) {
      this.stats.baselineHitRate = this.baselineResponses / this.stats.baselineMessages;
    }
  }

  /**
   * Get detailed analysis for debugging
   */
  getDetailedAnalysis(): {
    config: SmartFilterConfig;
    stats: FilterStats;
    spamStats: any;
    keywordStats: any;
    probabilityConfig: any;
  } {
    return {
      config: this.config,
      stats: this.getStats(),
      spamStats: this.spamDetector.getStats(),
      keywordStats: this.keywordDetector.getStats(),
      probabilityConfig: this.probabilityGate.getConfig()
    };
  }

  /**
   * Add new trigger keywords
   */
  addTriggerKeywords(keywords: string[]): void {
    this.keywordDetector.addKeywords(keywords);
    this.config.triggerKeywords.push(...keywords);
  }

  /**
   * Remove trigger keywords
   */
  removeTriggerKeywords(keywords: string[]): void {
    this.keywordDetector.removeKeywords(keywords);
    this.config.triggerKeywords = this.config.triggerKeywords.filter(
      keyword => !keywords.includes(keyword)
    );
  }

  /**
   * Get current trigger keywords
   */
  getTriggerKeywords(): string[] {
    return this.keywordDetector.getKeywords();
  }

  /**
   * Track Julia's message for context analysis
   */
  trackJuliaMessage(channelId: string, messageId: string, content: string): void {
    if (!this.juliaMessageHistory.has(channelId)) {
      this.juliaMessageHistory.set(channelId, []);
    }

    const channelHistory = this.juliaMessageHistory.get(channelId)!;
    const juliaMessage: ChannelMessage = {
      messageId,
      authorId: 'julia', // Julia's bot ID
      authorUsername: 'Julia',
      content,
      timestamp: new Date(),
      isFromJulia: true
    };

    channelHistory.push(juliaMessage);

    // Keep only last 10 Julia messages per channel
    if (channelHistory.length > 10) {
      channelHistory.shift();
    }

    // Update conversation context
    const context = this.conversationContexts.get(channelId) || {
      isInActiveConversation: false,
      conversationParticipants: [],
      messagesSinceJuliaResponse: 0
    };

    context.lastJuliaMessageTime = new Date();
    context.lastJuliaMessageId = messageId;
    context.messagesSinceJuliaResponse = 0;
    context.isInActiveConversation = true;

    this.conversationContexts.set(channelId, context);

    console.log(`📝 Tracked Julia message in channel ${channelId}: "${content}" (${content.length} chars)`);
  }

  /**
   * Analyze if a message is a reply to Julia
   */
  async analyzeReplyToJulia(message: string, channelId: string, authorId: string): Promise<ReplyAnalysis> {
    const conversationContext = this.getConversationContext(channelId);
    const juliaHistory = this.juliaMessageHistory.get(channelId) || [];

    // If no Julia messages in this channel, can't be a reply
    if (juliaHistory.length === 0 || !conversationContext.lastJuliaMessageTime) {
      return {
        isDirectReply: false,
        isContextualReply: false,
        isAddressingJulia: false,
        replyIndicators: [],
        confidenceScore: 0,
        reasoning: 'No Julia messages found in channel history'
      };
    }

    const timeSinceLastJulia = (Date.now() - conversationContext.lastJuliaMessageTime.getTime()) / 1000;
    const lastJuliaMessage = juliaHistory[juliaHistory.length - 1];

    // Time-based analysis
    let timeScore = 0;
    if (timeSinceLastJulia <= 30) timeScore = 1.0; // Within 30 seconds
    else if (timeSinceLastJulia <= 120) timeScore = 0.8; // Within 2 minutes
    else if (timeSinceLastJulia <= 300) timeScore = 0.5; // Within 5 minutes
    else if (timeSinceLastJulia <= 600) timeScore = 0.2; // Within 10 minutes
    else timeScore = 0.1; // Older than 10 minutes

    // Content-based analysis
    const replyIndicators = this.detectReplyIndicators(message);
    const isAddressingJulia = this.isAddressingJulia(message);
    const contextualRelevance = lastJuliaMessage ? this.analyzeContextualRelevance(message, lastJuliaMessage.content) : 0;

    // Calculate confidence score
    let confidenceScore = 0;

    // Time factor (40% weight)
    confidenceScore += timeScore * 0.4;

    // Reply indicators (30% weight)
    if (replyIndicators.length > 0) {
      confidenceScore += Math.min(replyIndicators.length * 0.15, 0.3);
    }

    // Addressing Julia (20% weight)
    if (isAddressingJulia) {
      confidenceScore += 0.2;
    }

    // Contextual relevance (10% weight)
    confidenceScore += contextualRelevance * 0.1;

    // Conversation flow bonus
    if (conversationContext.messagesSinceJuliaResponse <= 2) {
      confidenceScore += 0.1; // Bonus for immediate replies
    }

    // Determine reply types
    const isDirectReply = confidenceScore >= 0.7;
    const isContextualReply = confidenceScore >= 0.4 && confidenceScore < 0.7;

    let reasoning = `Time since Julia: ${timeSinceLastJulia.toFixed(0)}s (score: ${timeScore.toFixed(2)})`;
    if (replyIndicators.length > 0) {
      reasoning += `, Reply indicators: ${replyIndicators.join(', ')}`;
    }
    if (isAddressingJulia) {
      reasoning += `, Addressing Julia`;
    }
    reasoning += `, Contextual relevance: ${contextualRelevance.toFixed(2)}`;

    return {
      isDirectReply,
      isContextualReply,
      isAddressingJulia,
      replyIndicators,
      confidenceScore: Math.min(confidenceScore, 1.0),
      reasoning
    };
  }

  /**
   * Get conversation context for a channel
   */
  private getConversationContext(channelId: string): ConversationContext {
    const context = this.conversationContexts.get(channelId);
    if (!context) {
      const newContext: ConversationContext = {
        isInActiveConversation: false,
        conversationParticipants: [],
        messagesSinceJuliaResponse: 0
      };
      this.conversationContexts.set(channelId, newContext);
      return newContext;
    }

    // Update time since last Julia message
    if (context.lastJuliaMessageTime) {
      context.timeSinceLastJuliaMessage = (Date.now() - context.lastJuliaMessageTime.getTime()) / 1000;

      // Mark conversation as inactive if too much time has passed
      if (context.timeSinceLastJuliaMessage > 600) { // 10 minutes
        context.isInActiveConversation = false;
      }
    }

    return context;
  }

  /**
   * Update conversation context with new message
   */
  private updateConversationContext(channelId: string, messageContext: MessageContext, isReplyToJulia: boolean): void {
    const context = this.getConversationContext(channelId);

    // Add participant if not already tracked
    if (!context.conversationParticipants.includes(messageContext.authorId)) {
      context.conversationParticipants.push(messageContext.authorId);
    }

    // Increment messages since Julia's response
    context.messagesSinceJuliaResponse++;

    // If this is a reply to Julia, mark conversation as active
    if (isReplyToJulia) {
      context.isInActiveConversation = true;
    }

    this.conversationContexts.set(channelId, context);
  }

  /**
   * Detect reply indicators in message
   */
  private detectReplyIndicators(message: string): string[] {
    const indicators: string[] = [];
    const lowerMessage = message.toLowerCase();

    // Arabic reply indicators
    const arabicIndicators = [
      'ايوة', 'اه', 'لا', 'ماشي', 'تمام', 'اوكي', 'حاضر', 'طيب', 'بس', 'لكن',
      'ازاي', 'ليه', 'امتى', 'فين', 'مين', 'ايه', 'هو', 'هي', 'دي', 'ده',
      'صح', 'غلط', 'معقول', 'جد', 'بجد', 'والله', 'يعني', 'اصل', 'انتي', 'انت', 'بنتي'
    ];

    // Franco reply indicators
    const francoIndicators = [
      'ah', 'aywa', 'la2', 'mashi', 'tamam', 'ok', 'okay', 'tayeb', 'bas', 'laken',
      'ezay', 'leh', 'emta', 'fein', 'meen', 'eh', 'howa', 'heya', 'di', 'da',
      'sa7', '3alt', 'ma32ool', 'gad', 'bgad', 'wallahi', 'ya3ni', 'asl',
      '3ayz', '3ayza', 'mesh', 'msh', 'keda', 'kaman', 'enty', 'benty', 'bnty'
    ];

    // English reply indicators
    const englishIndicators = [
      'yes', 'no', 'yeah', 'nah', 'okay', 'ok', 'sure', 'right', 'wrong',
      'how', 'why', 'when', 'where', 'who', 'what', 'really', 'seriously',
      'but', 'however', 'although', 'actually', 'well', 'so', 'then', 'you'
    ];

    // Question indicators
    const questionIndicators = ['?', 'هل', 'ايه', 'ازاي', 'ليه', 'امتى', 'فين', 'مين'];

    // Check for indicators
    for (const indicator of [...arabicIndicators, ...francoIndicators, ...englishIndicators]) {
      if (lowerMessage.includes(indicator)) {
        indicators.push(indicator);
      }
    }

    // Check for questions
    for (const qIndicator of questionIndicators) {
      if (lowerMessage.includes(qIndicator)) {
        indicators.push(`question:${qIndicator}`);
      }
    }

    // Check for direct responses (starts with common reply words)
    const messageStart = lowerMessage.trim().split(' ')[0];
    const directResponseStarters = ['yes', 'no', 'yeah', 'nah', 'ايوة', 'اه', 'لا', 'ah', 'aywa', 'la2'];
    if (messageStart && directResponseStarters.includes(messageStart)) {
      indicators.push(`direct_start:${messageStart}`);
    }

    return [...new Set(indicators)]; // Remove duplicates
  }

  /**
   * Check if message is addressing Julia specifically
   */
  private isAddressingJulia(message: string): boolean {
    const lowerMessage = message.toLowerCase();

    // Direct addressing patterns
    const addressingPatterns = [
      /^julia[,:]?\s/i, // "Julia, ..." or "Julia: ..."
      /\bjulia\b.*[?!]/i, // "Julia?" or "Julia!"
      /يا\s*جوليا/i, // "يا جوليا"
      /جوليا\s*[،,]/i, // "جوليا،" or "جوليا,"
      /^(hey|hi|hello)\s*julia/i, // "Hey Julia"
      /julia\s*(what|how|why|when|where)/i, // "Julia what..."
    ];

    return addressingPatterns.some(pattern => pattern.test(message));
  }

  /**
   * Analyze contextual relevance between user message and Julia's last message
   */
  private analyzeContextualRelevance(userMessage: string, juliaMessage: string): number {
    const userWords = this.extractKeywords(userMessage.toLowerCase());
    const juliaWords = this.extractKeywords(juliaMessage.toLowerCase());

    if (userWords.length === 0 || juliaWords.length === 0) {
      return 0;
    }

    // Find common words
    const commonWords = userWords.filter(word => juliaWords.includes(word));

    // Calculate relevance score
    const relevanceScore = commonWords.length / Math.max(userWords.length, juliaWords.length);

    return Math.min(relevanceScore, 1.0);
  }

  /**
   * Cleanup resources
   */
  cleanup(): void {
    this.spamDetector.stopCleanup();
    this.spamDetector.clearAllBuffers();
    this.juliaMessageHistory.clear();
    this.conversationContexts.clear();
  }
}