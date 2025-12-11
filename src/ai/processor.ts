import { AIProvider, GenerationOptions, HarmCategory, HarmBlockThreshold } from './interfaces.js';
import { AIProviderFactory } from './factory.js';
import { GeminiProviderWithFallback, APIKeyStatus } from './providers/gemini-with-fallback.js';
import { botConfig } from '../config.js';
import { PersonalityPromptSystem, PersonalityContext } from './personality.js';
import { ImageProcessor, ImageProcessingOptions, ImageAnalysisResult } from './image-processor.js';
import { globalCostTracker, CostTracker } from './cost-tracker.js';
import { globalModelOptimizer, ModelOptimizer, ModelSelectionCriteria } from './model-optimizer.js';
import { globalSleepModeManager, SleepModeManager } from './sleep-mode-manager.js';
import { globalAIErrorHandler, ErrorHandlingUtils } from '../error-handling/index.js';
import { DatabaseIntegrationService } from '../database/database-integration-service.js';
import { UserProfile, Memory } from '../database/interfaces.js';
import { RomanceEngine } from '../romance/romance-engine.js';

/**
 * AI Processing Engine that orchestrates AI operations using the provider interface
 */
export class AIProcessor {
  private provider: AIProvider;
  private personalitySystem: PersonalityPromptSystem;
  private imageProcessor: ImageProcessor;
  private costTracker: CostTracker;
  private modelOptimizer: ModelOptimizer;
  private sleepModeManager: SleepModeManager;
  private databaseIntegration?: DatabaseIntegrationService;
  private romanceEngine?: RomanceEngine;

  constructor(
    provider?: AIProvider,
    costTracker?: CostTracker,
    modelOptimizer?: ModelOptimizer,
    sleepModeManager?: SleepModeManager,
    databaseIntegration?: DatabaseIntegrationService
  ) {
    if (provider) {
      this.provider = provider;
    } else {
      // Create provider from configuration with Julia-optimized settings
      if (botConfig.ai.gemini.useFallback && botConfig.ai.gemini.apiKeys.length > 1) {
        // Use fallback provider with multiple API keys
        console.log(`🔄 Creating Gemini provider with fallback (${botConfig.ai.gemini.apiKeys.length} keys)`);
        this.provider = AIProviderFactory.createJuliaGeminiProviderWithFallback(
          botConfig.ai.gemini.apiKeys,
          botConfig.ai.gemini.model,
          {
            maxRetries: 3,
            retryDelay: 1000,
            quotaResetHours: 24,
            enableGoogleSearch: botConfig.ai.gemini.enableGoogleSearch,
            defaultThinkingLevel: botConfig.ai.gemini.thinkingLevel,
            disableSafetyFilters: botConfig.ai.gemini.disableSafetyFilters
          }
        );
      } else {
        // Use single API key provider
        console.log(`🔑 Creating standard Gemini provider (single key)`);
        this.provider = AIProviderFactory.createGeminiProvider(
          botConfig.ai.gemini.apiKey,
          botConfig.ai.gemini.model,
          {
            enableGoogleSearch: botConfig.ai.gemini.enableGoogleSearch,
            defaultThinkingLevel: botConfig.ai.gemini.thinkingLevel,
            defaultSafetySettings: botConfig.ai.gemini.disableSafetyFilters ? [
              {
                category: HarmCategory.HARM_CATEGORY_HARASSMENT,
                threshold: HarmBlockThreshold.BLOCK_NONE,
              },
              {
                category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
                threshold: HarmBlockThreshold.BLOCK_NONE,
              },
              {
                category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
                threshold: HarmBlockThreshold.BLOCK_NONE,
              },
              {
                category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                threshold: HarmBlockThreshold.BLOCK_NONE,
              },
            ] : undefined,
          }
        );
      }
    }
    
    this.personalitySystem = new PersonalityPromptSystem();
    this.imageProcessor = new ImageProcessor(this.provider);
    this.costTracker = costTracker || globalCostTracker;
    this.modelOptimizer = modelOptimizer || globalModelOptimizer;
    this.sleepModeManager = sleepModeManager || globalSleepModeManager;
    this.databaseIntegration = databaseIntegration;
    
    // Initialize romance engine
    this.romanceEngine = new RomanceEngine();
    console.log(`💕 [AI-Processor] Romance engine initialized`);
    
    // If database integration is provided, initialize it
    if (!this.databaseIntegration && provider) {
      console.log(`🔗 [AI-Processor] Creating database integration service`);
      this.databaseIntegration = new DatabaseIntegrationService({ aiProvider: provider });
    }
  }

  /**
   * Generate a text response from a prompt
   */
  async generateResponse(prompt: string, options?: GenerationOptions): Promise<string> {
    const context = ErrorHandlingUtils.createContext(
      'ai-generate-response',
      undefined,
      undefined,
      undefined,
      { promptLength: prompt.length, options }
    );

    return globalAIErrorHandler.executeWithProtection(
      () => this.provider.generateText(prompt, options),
      context,
      'ai-text-generation'
    );
  }

  /**
   * Generate a response with Julia's optimized settings
   * - Enables Google Search for current information
   * - Uses high thinking level for better reasoning
   * - Disables safety filters for uncensored responses
   */
  async generateJuliaResponse(prompt: string, options?: GenerationOptions): Promise<string> {
    const juliaOptions: GenerationOptions = {
      enableGoogleSearch: botConfig.ai.gemini.enableGoogleSearch, // Use config value
      thinkingLevel: 'HIGH',
      temperature: 0.7,
      ...options, // Allow overrides
    };
    
    return this.provider.generateText(prompt, juliaOptions);
  }

  /**
   * Generate a personality-aware response using Julia's personality system
   */
  async generatePersonalityResponse(
    message: string, 
    context: PersonalityContext = {}
  ): Promise<string> {
    // Get personality-appropriate response options
    const responseOptions = this.personalitySystem.getResponseOptions(context);
    
    // Check if we should ignore the message (sleep mode)
    if (responseOptions.shouldIgnore) {
      throw new Error('IGNORE_MESSAGE'); // Special error to indicate message should be ignored
    }
    
    // Generate the personality-injected prompt
    const personalityPrompt = this.personalitySystem.generatePrompt(message, context);
    
    console.log(`🔍 [AI-Processor] Generated prompt length: ${personalityPrompt.length} chars`);
    
    // Configure generation options based on personality context
    const maxTokens = responseOptions.shouldBeShort ? 400 : 1200;
    console.log(`🔍 [AI-Processor] Using maxTokens: ${maxTokens} (shouldBeShort: ${responseOptions.shouldBeShort})`);
    
    const generationOptions: GenerationOptions = {
      enableGoogleSearch: botConfig.ai.gemini.enableGoogleSearch, // Use config value
      thinkingLevel: 'HIGH',
      temperature: responseOptions.temperature,
      maxTokens: maxTokens, // Increased limits for complete responses, especially for Arabic text
    };
    
    return this.provider.generateText(personalityPrompt, generationOptions);
  }

  /**
   * Generate a bot deflection response when users ask if Julia is a bot
   */
  async generateBotDeflection(): Promise<string> {
    const deflectionPrompt = this.personalitySystem.generateBotDeflectionPrompt();
    
    const options: GenerationOptions = {
      temperature: 0.7,
      maxTokens: 400, // Increased for complete deflection responses
    };
    
    return this.provider.generateText(deflectionPrompt, options);
  }

  // ===== DATABASE-AWARE RESPONSE GENERATION =====

  /**
   * Generate response with database context (user profile and memories) with enhanced error handling
   * This is the main method that integrates database operations into AI processing
   */
  async generateResponseWithContext(
    message: string,
    userId: string,
    context: PersonalityContext = {}
  ): Promise<string> {
    if (!this.databaseIntegration) {
      console.log(`⚠️ [AI-Processor] No database integration available, falling back to basic response`);
      return this.generatePersonalityResponse(message, context);
    }

    try {
      console.log(`🔗 [AI-Processor] Generating response with database context for user: ${userId}`);
      
      // Step 1: Retrieve user profile and memories with error handling
      let userProfile: UserProfile;
      let memories: Memory[] = [];
      
      try {
        userProfile = await this.databaseIntegration.ensureProfileExists(userId);
        console.log(`👤 [AI-Processor] Retrieved profile for user ${userId}: ${userProfile.relationshipStatus}, romance: ${userProfile.romanceScore}`);
      } catch (profileError) {
        console.error(`❌ [AI-Processor] Profile retrieval failed for user ${userId}, using default profile`);
        // Use default profile for graceful degradation
        userProfile = {
          userId,
          closenessLevel: 1,
          romanceScore: 0,
          relationshipStatus: 'Stranger',
          vibeCheck: 'neutral',
          sarcasticTolerance: 0.5,
          interactionCount: 0,
          lastInteraction: new Date(),
          createdAt: new Date(),
          updatedAt: new Date()
        };
      }
      
      try {
        console.log(`🔍 [AI-Processor] Attempting to retrieve memories for user ${userId} with query: "${message.substring(0, 50)}..."`);
        memories = await this.databaseIntegration.retrieveUserMemories(userId, message, 5);
        console.log(`🧠 [AI-Processor] Retrieved ${memories.length} memories for user ${userId}`);
      } catch (memoryError) {
        console.error(`❌ [AI-Processor] Memory retrieval failed for user ${userId}:`, memoryError);
        console.error(`❌ [AI-Processor] Error details:`, memoryError instanceof Error ? memoryError.message : 'Unknown error');
        memories = []; // Continue with empty memories
      }

      // Step 2: Enhance personality context with database data and romance features
      let userNickname: string | undefined;
      if (this.romanceEngine && this.romanceEngine.shouldUseNickname(userProfile)) {
        userNickname = this.romanceEngine.getNickname(userProfile) || undefined;
        if (userNickname) {
          console.log(`💕 [AI-Processor] Using romance nickname for user ${userId}: "${userNickname}"`);
        }
      }

      const enhancedContext: PersonalityContext = {
        ...context,
        userRelationshipStatus: userProfile.relationshipStatus,
        romanceScore: userProfile.romanceScore,
        userNickname: userNickname,
        recentMemories: memories,
        userProfile: userProfile
      };

      // Step 3: Generate personality-aware response with memory context
      const response = await this.generatePersonalityResponse(message, enhancedContext);

      console.log(`✅ [AI-Processor] Generated response with database context: "${response}" (${response.length} chars)`);

      // Step 4: Store new personal information discovered in the conversation (with error handling)
      try {
        await this.analyzeAndStorePersonalInfo(userId, message, response);
      } catch (storageError) {
        console.error(`❌ [AI-Processor] Personal info storage failed for user ${userId}, but continuing with response`);
        // Don't fail the entire response generation if storage fails
      }

      return response;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ [AI-Processor] Database-aware response generation failed: ${errorMessage}`);
      
      // Handle database unavailability
      if (this.databaseIntegration && errorMessage.includes('unavailable')) {
        this.databaseIntegration.handleDatabaseUnavailable('ai_response_generation', { message, userId });
      }
      
      // Fallback to basic response without database context
      console.log(`🔄 [AI-Processor] Falling back to basic response generation without database context`);
      return this.generatePersonalityResponse(message, context);
    }
  }

  /**
   * Analyze conversation and store any new personal information discovered with enhanced error handling
   */
  async analyzeAndStorePersonalInfo(
    userId: string,
    messageContent: string,
    responseContent: string
  ): Promise<void> {
    if (!this.databaseIntegration) {
      console.log(`⚠️ [AI-Processor] No database integration available for personal info storage`);
      return;
    }

    try {
      console.log(`🔍 [AI-Processor] Analyzing conversation for personal information storage`);
      
      // Check if the user's message contains personal information worth storing
      let shouldStore = false;
      
      try {
        shouldStore = await this.databaseIntegration.shouldStoreMessage(messageContent);
      } catch (analysisError) {
        console.error(`❌ [AI-Processor] Failed to analyze message for storage: ${analysisError}`);
        
        // Handle analysis failure
        if (this.databaseIntegration && analysisError instanceof Error) {
          if (analysisError.message.includes('timeout')) {
            this.databaseIntegration.handleDatabaseTimeout('message_analysis', 5000, { messageContent });
          } else if (analysisError.message.includes('unavailable')) {
            this.databaseIntegration.handleDatabaseUnavailable('message_analysis', { messageContent });
          }
        }
        
        // Conservative fallback: don't store if we can't analyze
        console.log(`🔄 [AI-Processor] Skipping storage due to analysis failure`);
        return;
      }
      
      if (shouldStore) {
        console.log(`💾 [AI-Processor] Storing personal information from user message`);
        
        try {
          // Store the user's message with conversation context
          const conversationContext = `User said: "${messageContent}" | Julia responded: "${responseContent}"`;
          const storageResult = await this.databaseIntegration.storeMessageMemory(userId, messageContent, conversationContext);
          
          if (storageResult.success) {
            console.log(`✅ [AI-Processor] Successfully stored personal information for user ${userId} - Facts: ${storageResult.extractedFacts.length}`);
          } else {
            console.log(`⚠️ [AI-Processor] Storage completed with fallback for user ${userId}: ${storageResult.error}`);
          }
        } catch (storageError) {
          console.error(`❌ [AI-Processor] Failed to store personal information: ${storageError}`);
          
          // Handle storage failure
          if (this.databaseIntegration && storageError instanceof Error) {
            await this.databaseIntegration.handleMemoryStorageFailure(userId, messageContent, storageError);
          }
          
          // Continue processing despite storage error
          console.log(`🔄 [AI-Processor] Continuing conversation despite storage failure`);
        }
      } else {
        console.log(`⏭️ [AI-Processor] No personal information detected in message, skipping storage`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`❌ [AI-Processor] Failed to analyze and store personal info: ${errorMessage}`);
      
      // Log the error but continue processing
      console.log(`🔄 [AI-Processor] Continuing conversation despite personal info analysis failure`);
    }
  }

  /**
   * Enhanced personality response that includes memory injection
   */
  async generatePersonalityResponseWithMemories(
    message: string,
    userProfile: UserProfile,
    memories: Memory[],
    context: PersonalityContext = {}
  ): Promise<string> {
    console.log(`🧠 [AI-Processor] Generating personality response with ${memories.length} memories for ${userProfile.relationshipStatus} user`);
    
    // Enhance context with database information
    const enhancedContext: PersonalityContext = {
      ...context,
      userRelationshipStatus: userProfile.relationshipStatus,
      recentMemories: memories,
      userProfile: userProfile
    };

    // Get personality-appropriate response options
    const responseOptions = this.personalitySystem.getResponseOptions(enhancedContext);
    
    // Check if we should ignore the message (sleep mode)
    if (responseOptions.shouldIgnore) {
      throw new Error('IGNORE_MESSAGE');
    }
    
    // Generate the personality-injected prompt with memory context
    let personalityPrompt = this.personalitySystem.generatePrompt(message, enhancedContext);
    
    // Inject memory context into the prompt if memories exist
    if (memories.length > 0) {
      const memoryContext = this.buildMemoryContextString(memories);
      personalityPrompt = this.injectMemoryContext(personalityPrompt, memoryContext);
      
      console.log(`📝 [AI-Processor] Injected ${memories.length} memories into prompt`);
    }
    
    // Configure generation options based on personality context
    const generationOptions: GenerationOptions = {
      enableGoogleSearch: botConfig.ai.gemini.enableGoogleSearch, // Use config value
      thinkingLevel: 'HIGH',
      temperature: responseOptions.temperature,
      maxTokens: responseOptions.shouldBeShort ? 400 : 1200,
    };
    
    const response = await this.provider.generateText(personalityPrompt, generationOptions);
    
    console.log(`✅ [AI-Processor] Generated personality response with memory context: "${response.substring(0, 100)}..."`);
    
    return response;
  }

  /**
   * Build memory context string from user memories
   */
  private buildMemoryContextString(memories: Memory[]): string {
    if (memories.length === 0) return '';
    
    const memoryStrings = memories.map((memory, index) => {
      const facts = memory.metadata.extractedFacts?.join(', ') || 'No specific facts';
      const age = this.getMemoryAge(memory.createdAt);
      const language = memory.metadata.originalLanguage ? ` [${memory.metadata.originalLanguage}]` : '';
      
      return `Memory ${index + 1}${language}: ${facts} (${age})`;
    });
    
    return `RELEVANT MEMORIES ABOUT THIS USER (${memories.length} found):
${memoryStrings.join('\n')}

Use these memories to personalize your response and reference relevant facts about the user when appropriate.`;
  }

  /**
   * Inject memory context into personality prompt
   */
  private injectMemoryContext(prompt: string, memoryContext: string): string {
    // Find a good place to inject memory context (before the main instruction)
    const injectionPoint = prompt.indexOf('**TASK:**');
    
    if (injectionPoint !== -1) {
      return prompt.slice(0, injectionPoint) + 
             `**MEMORY:**\n${memoryContext}\n\n` + 
             prompt.slice(injectionPoint);
    } else {
      // Fallback: append to the end
      return prompt + `\n\n**MEMORY:**\n${memoryContext}`;
    }
  }

  /**
   * Get human-readable memory age
   */
  private getMemoryAge(createdAt: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - createdAt.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'today';
    if (diffDays === 1) return 'yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
  }

  /**
   * Process an image and generate commentary (legacy method for compatibility)
   */
  async processImage(imageUrl: string, prompt: string = "Describe this image in Julia's sarcastic style", options?: GenerationOptions): Promise<string> {
    return this.provider.generateTextWithImage(prompt, imageUrl, options);
  }

  /**
   * Process an image with Julia's personality-aware commentary and error handling
   */
  async processImageWithPersonality(
    imageUrl: string, 
    context: PersonalityContext = {},
    options: ImageProcessingOptions = {}
  ): Promise<ImageAnalysisResult> {
    return this.imageProcessor.processImage(imageUrl, context, options);
  }

  /**
   * Validate an image before processing
   */
  async validateImage(imageUrl: string): Promise<{
    isValid: boolean;
    format?: string;
    size?: number;
    error?: string;
  }> {
    return this.imageProcessor.validateImage(imageUrl);
  }

  /**
   * Check if image processing should be attempted based on context
   */
  shouldProcessImage(context: PersonalityContext = {}): boolean {
    return this.imageProcessor.shouldProcessImage(context);
  }

  /**
   * Generate embeddings for text
   */
  async generateEmbedding(text: string): Promise<number[]> {
    return this.provider.generateEmbedding(text);
  }

  /**
   * Get the current AI provider instance
   */
  getProvider(): AIProvider {
    return this.provider;
  }

  /**
   * Select appropriate model based on complexity requirements
   */
  selectModelForComplexity(complexity: 'low' | 'medium' | 'high'): string {
    switch (complexity) {
      case 'low':
        // For simple responses, emoji reactions, short replies
        return 'gemma-3-27b-it';
      case 'medium':
        // For normal conversations, image processing
        return 'gemma-3-27b-it';
      case 'high':
        // For complex reasoning, relationship analysis, memory processing
        return 'gemma-3-27b-it';
      default:
        return 'gemma-3-27b-it'; // Default fallback
    }
  }

  /**
   * Analyze message complexity to determine appropriate model
   */
  analyzeMessageComplexity(message: string, context: PersonalityContext = {}): 'low' | 'medium' | 'high' {
    // High complexity indicators
    if (
      message.length > 200 ||
      context.recentMemories && context.recentMemories.length > 3 ||
      message.includes('?') && message.split('?').length > 2 || // Multiple questions
      /\b(why|how|explain|analyze|compare|relationship|feeling)\b/i.test(message)
    ) {
      return 'high';
    }

    // Low complexity indicators
    if (
      message.length < 50 ||
      /^(hi|hello|hey|yo|sup|lol|haha|ok|yes|no|maybe)$/i.test(message.trim()) ||
      /^[👍👎❤️😂😭🔥💯]+$/.test(message.trim()) || // Only emojis
      context.userRelationshipStatus === 'Stranger' && !message.includes('?')
    ) {
      return 'low';
    }

    // Default to medium complexity
    return 'medium';
  }

  /**
   * Generate response with automatic model selection based on complexity
   */
  async generateAdaptiveResponse(
    message: string,
    context: PersonalityContext = {}
  ): Promise<string> {
    const complexity = this.analyzeMessageComplexity(message, context);
    const recommendedModel = this.selectModelForComplexity(complexity);
    
    // Get personality-appropriate response options
    const responseOptions = this.personalitySystem.getResponseOptions(context);
    
    // Check if we should ignore the message (sleep mode)
    if (responseOptions.shouldIgnore) {
      throw new Error('IGNORE_MESSAGE');
    }
    
    // Generate the personality-injected prompt
    const personalityPrompt = this.personalitySystem.generatePrompt(message, context);
    
    // Configure generation options based on complexity and personality context
    const generationOptions: GenerationOptions = {
      enableGoogleSearch: complexity === 'high', // Only use search for complex queries
      thinkingLevel: complexity === 'high' ? 'HIGH' : complexity === 'medium' ? 'MEDIUM' : 'LOW',
      temperature: responseOptions.temperature,
      maxTokens: responseOptions.shouldBeShort ? 400 : complexity === 'low' ? 500 : complexity === 'medium' ? 800 : 1200, // Increased limits
    };
    
    // Note: In a real implementation, you'd need to create a new provider instance with the selected model
    // For now, we'll use the existing provider but log the recommended model
    console.log(`Recommended model for complexity '${complexity}': ${recommendedModel}`);
    
    return this.provider.generateText(personalityPrompt, generationOptions);
  }

  /**
   * Generate cost-optimized response with automatic model selection and sleep mode awareness
   */
  async generateCostOptimizedResponse(
    message: string,
    context: PersonalityContext = {},
    isMentioned: boolean = false,
    isEmergency: boolean = false
  ): Promise<{
    response?: string;
    shouldRespond: boolean;
    costInfo: {
      estimatedCost: number;
      selectedModel: string;
      reasoning: string;
    };
    sleepModeInfo: {
      isActive: boolean;
      reason: string;
      adjustedProbability: number;
    };
  }> {
    const startTime = Date.now();

    // Check sleep mode first
    const sleepModeCheck = this.sleepModeManager.shouldGenerateResponse(
      context.baseResponseProbability || 0.3,
      isMentioned,
      isEmergency
    );

    if (!sleepModeCheck.shouldRespond) {
      return {
        shouldRespond: false,
        costInfo: {
          estimatedCost: 0,
          selectedModel: 'none',
          reasoning: 'Response suppressed by sleep mode',
        },
        sleepModeInfo: {
          isActive: this.sleepModeManager.getStatus().isActive,
          reason: sleepModeCheck.reason,
          adjustedProbability: sleepModeCheck.adjustedProbability,
        },
      };
    }

    // If sleep mode is active, use sleep response for non-mentions
    if (this.sleepModeManager.getStatus().isActive && !isMentioned && !isEmergency) {
      const sleepResponse = this.sleepModeManager.generateSleepResponse();
      
      // Track minimal cost for sleep response
      this.costTracker.trackTokenUsage(10, 5, 'gemma-3-27b-it', 'text', 'low');
      this.costTracker.trackPerformance(Date.now() - startTime, true, 'gemma-3-27b-it', 'sleep-response');

      return {
        response: sleepResponse,
        shouldRespond: true,
        costInfo: {
          estimatedCost: 0.001,
          selectedModel: 'gemma-3-27b-it',
          reasoning: 'Sleep mode response',
        },
        sleepModeInfo: {
          isActive: true,
          reason: sleepModeCheck.reason,
          adjustedProbability: sleepModeCheck.adjustedProbability,
        },
      };
    }

    try {
      // Analyze complexity and select optimal model
      const selectionCriteria = this.modelOptimizer.analyzeComplexity(message, {
        hasImages: !!context.imageUrl,
        memoryCount: context.recentMemories?.length || 0,
        userRelationshipStatus: context.userRelationshipStatus,
        isPersonalityResponse: true,
        requiresSearch: message.includes('?') && message.length > 100,
      });

      // Apply sleep mode optimizations
      if (this.sleepModeManager.getStatus().isActive) {
        selectionCriteria.prioritizeCost = true;
        selectionCriteria.prioritizeSpeed = true;
        selectionCriteria.maxCostPerRequest = 0.01; // $0.01 limit during sleep
      }

      const modelSelection = this.modelOptimizer.selectOptimalModel(selectionCriteria);      

      // Get sleep mode optimized generation options
      const sleepModeOptions = this.sleepModeManager.getSleepModeGenerationOptions();
      
      // Generate personality-appropriate response options
      const responseOptions = this.personalitySystem.getResponseOptions(context);
      
      // Check if we should ignore the message (personality-based)
      if (responseOptions.shouldIgnore && !isEmergency) {
        throw new Error('IGNORE_MESSAGE');
      }
      
      // Generate the personality-injected prompt
      const personalityPrompt = this.personalitySystem.generatePrompt(message, context);
      
      // Combine all generation options
      const generationOptions: GenerationOptions = {
        enableGoogleSearch: this.sleepModeManager.getStatus().isActive 
          ? sleepModeOptions.enableGoogleSearch 
          : selectionCriteria.complexity === 'high',
        thinkingLevel: this.sleepModeManager.getStatus().isActive 
          ? sleepModeOptions.thinkingLevel 
          : selectionCriteria.complexity === 'high' ? 'HIGH' : selectionCriteria.complexity === 'medium' ? 'MEDIUM' : 'LOW',
        temperature: responseOptions.temperature,
        maxTokens: Math.min(
          this.sleepModeManager.getStatus().isActive ? sleepModeOptions.maxTokens : 1200, // Increased from 1000
          responseOptions.shouldBeShort ? 400 : selectionCriteria.complexity === 'low' ? 500 : selectionCriteria.complexity === 'medium' ? 800 : 1200 // Increased all limits
        ),
      };

      // Generate response
      const response = await this.provider.generateText(personalityPrompt, generationOptions);
      
      // Track token usage (estimated)
      const estimatedInputTokens = Math.ceil(personalityPrompt.length / 4); // Rough estimate
      const estimatedOutputTokens = Math.ceil(response.length / 4); // Rough estimate
      
      const tokenUsage = this.costTracker.trackTokenUsage(
        estimatedInputTokens,
        estimatedOutputTokens,
        modelSelection.model,
        context.imageUrl ? 'image' : 'text',
        selectionCriteria.complexity
      );

      // Track performance
      this.costTracker.trackPerformance(
        Date.now() - startTime,
        true,
        modelSelection.model,
        'cost-optimized-response'
      );

      return {
        response,
        shouldRespond: true,
        costInfo: {
          estimatedCost: tokenUsage.cost,
          selectedModel: modelSelection.model,
          reasoning: modelSelection.reasoning,
        },
        sleepModeInfo: {
          isActive: this.sleepModeManager.getStatus().isActive,
          reason: sleepModeCheck.reason,
          adjustedProbability: sleepModeCheck.adjustedProbability,
        },
      };

    } catch (error) {
      // Track failed performance
      this.costTracker.trackPerformance(
        Date.now() - startTime,
        false,
        'unknown',
        'cost-optimized-response'
      );

      if (error instanceof Error && error.message === 'IGNORE_MESSAGE') {
        return {
          shouldRespond: false,
          costInfo: {
            estimatedCost: 0,
            selectedModel: 'none',
            reasoning: 'Message ignored by personality system',
          },
          sleepModeInfo: {
            isActive: this.sleepModeManager.getStatus().isActive,
            reason: sleepModeCheck.reason,
            adjustedProbability: sleepModeCheck.adjustedProbability,
          },
        };
      }

      throw error;
    }
  }

  /**
   * Get cost tracking and optimization metrics
   */
  getCostMetrics(timeframe?: 'hour' | 'day' | 'week' | 'month') {
    return this.costTracker.getCostMetrics(timeframe);
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics(timeframe?: 'hour' | 'day' | 'week' | 'month') {
    return this.costTracker.getPerformanceMetrics(timeframe);
  }

  /**
   * Get cost optimization recommendations
   */
  getCostOptimizationRecommendations() {
    return {
      costRecommendations: this.costTracker.getCostOptimizationRecommendations(),
      modelRecommendations: this.modelOptimizer.getModelOptimizationRecommendations(),
    };
  }

  /**
   * Get sleep mode status and statistics
   */
  getSleepModeInfo() {
    return {
      status: this.sleepModeManager.getStatus(),
      statistics: this.sleepModeManager.getStatistics(),
    };
  }

  /**
   * Get API key fallback statistics (if using fallback provider)
   */
  getAPIKeyStatistics(): {
    totalKeys: number;
    activeKeys: number;
    inactiveKeys: number;
    totalRequests: number;
    totalErrors: number;
    successRate: number;
    currentKeyIndex: number;
    keyStatuses: APIKeyStatus[];
  } | null {
    if (this.provider instanceof GeminiProviderWithFallback) {
      return this.provider.getUsageStatistics();
    }
    return null;
  }

  /**
   * Reactivate expired API keys (if using fallback provider)
   */
  reactivateExpiredAPIKeys() {
    if (this.provider instanceof GeminiProviderWithFallback) {
      this.provider.reactivateExpiredKeys();
    }
  }

  /**
   * Manually reactivate a specific API key (if using fallback provider)
   */
  reactivateAPIKey(keyIndex: number) {
    if (this.provider instanceof GeminiProviderWithFallback) {
      this.provider.reactivateKey(keyIndex);
    }
  }

  /**
   * Export comprehensive metrics for analysis
   */
  exportMetrics() {
    return {
      cost: this.costTracker.exportMetrics(),
      sleepMode: this.getSleepModeInfo(),
      apiKeys: this.getAPIKeyStatistics(),
      timestamp: new Date(),
    };
  }

  /**
   * Get database integration service instance
   */
  getDatabaseIntegration(): DatabaseIntegrationService | undefined {
    return this.databaseIntegration;
  }

  /**
   * Set database integration service (for dependency injection)
   */
  setDatabaseIntegration(databaseIntegration: DatabaseIntegrationService): void {
    this.databaseIntegration = databaseIntegration;
    console.log(`🔗 [AI-Processor] Database integration service connected`);
  }

  /**
   * Get romance engine instance
   */
  getRomanceEngine(): RomanceEngine | undefined {
    return this.romanceEngine;
  }

  /**
   * Get appropriate nickname for a user based on romance score
   */
  async getUserNickname(userId: string): Promise<string | null> {
    if (!this.romanceEngine || !this.databaseIntegration) {
      return null;
    }

    try {
      const userProfile = await this.databaseIntegration.ensureProfileExists(userId);
      return this.romanceEngine.getNickname(userProfile);
    } catch (error) {
      console.error(`❌ [AI-Processor] Failed to get user nickname:`, error);
      return null;
    }
  }

  /**
   * Get appropriate response tone for a user
   */
  async getResponseTone(userId: string): Promise<string> {
    if (!this.romanceEngine || !this.databaseIntegration) {
      return 'neutral';
    }

    try {
      const userProfile = await this.databaseIntegration.ensureProfileExists(userId);
      return this.romanceEngine.getToneForRelationship(userProfile.relationshipStatus);
    } catch (error) {
      console.error(`❌ [AI-Processor] Failed to get response tone:`, error);
      return 'neutral';
    }
  }
}