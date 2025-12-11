/**
 * Memory Ingestion Pipeline
 * Handles extraction of personal information, multilingual processing, and embedding generation
 */

import { AIProvider } from '../ai/interfaces.js';
import { Memory, MemoryMetadata } from './interfaces.js';
import { MemoryManager } from './memory-manager.js';
import { UniversalTextProcessor } from './universal-text-processor.js';

export interface PersonalInfoExtraction {
  facts: string[];
  emotionalContext?: string;
  conversationContext?: string;
}

export interface ProcessedText {
  originalText: string;
  keywords: string[];
  language: 'english' | 'arabic' | 'franco';
  translatedKeywords?: string[];
}

export interface MemoryIngestionResult {
  success: boolean;
  memoryId?: string;
  error?: string;
  extractedFacts: string[];
}

export class MemoryIngestionPipeline {
  private aiProvider: AIProvider;
  private memoryManager: MemoryManager;
  private textProcessor: UniversalTextProcessor;

  constructor(aiProvider: AIProvider, memoryManager?: MemoryManager) {
    this.aiProvider = aiProvider;
    this.memoryManager = memoryManager || new MemoryManager(aiProvider);
    this.textProcessor = new UniversalTextProcessor();
    
    // Set AI provider for intelligent processing
    this.textProcessor.setAIProvider(aiProvider);
  }

  /**
   * Main ingestion method - processes a message and stores relevant memories
   */
  async ingestMessage(
    userId: string,
    messageContent: string,
    conversationContext?: string
  ): Promise<MemoryIngestionResult> {
    try {
      // Step 1: Process multilingual text
      const processedText = await this.processMultilingualText(messageContent);
      
      // Step 2: Extract personal information
      const extraction = await this.extractPersonalInformation(messageContent, conversationContext);
      
      // If no facts were extracted, don't store the memory
      if (extraction.facts.length === 0) {
        return {
          success: true,
          extractedFacts: [],
        };
      }

      // Step 3: Generate embedding for the content
      const embedding = await this.aiProvider.generateEmbedding(messageContent);

      // Step 4: Prepare metadata
      const metadata: MemoryMetadata = {
        originalLanguage: processedText.language,
        extractedFacts: extraction.facts,
        emotionalContext: extraction.emotionalContext,
        conversationContext: extraction.conversationContext,
      };

      // Step 5: Store the memory
      const storeResult = await this.memoryManager.storeMemory(
        userId,
        messageContent,
        processedText.keywords,
        embedding,
        metadata
      );

      if (!storeResult.success) {
        return {
          success: false,
          error: storeResult.error,
          extractedFacts: extraction.facts,
        };
      }

      return {
        success: true,
        memoryId: storeResult.data?.id,
        extractedFacts: extraction.facts,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error during ingestion',
        extractedFacts: [],
      };
    }
  }

  /**
   * Extract personal information from message content using AI
   */
  async extractPersonalInformation(
    messageContent: string,
    conversationContext?: string
  ): Promise<PersonalInfoExtraction> {
    try {
      const prompt = this.buildExtractionPrompt(messageContent, conversationContext);
      const response = await this.aiProvider.generateText(prompt, {
        temperature: 0.3, // Lower temperature for more consistent extraction
        maxTokens: 500,
      });

      return this.parseExtractionResponse(response);
    } catch (error) {
      console.error('Failed to extract personal information:', error);
      return { facts: [] };
    }
  }

  /**
   * Process multilingual text (English, Arabic, Franco)
   */
  async processMultilingualText(text: string): Promise<ProcessedText> {
    const language = this.detectLanguage(text);
    const keywords = await this.extractKeywords(text);
    
    let translatedKeywords: string[] | undefined;
    
    // If text is Arabic or Franco, generate English keywords for better search
    if (language === 'arabic' || language === 'franco') {
      try {
        translatedKeywords = await this.translateKeywords(keywords, language);
      } catch (error) {
        console.error('Failed to translate keywords:', error);
        // Continue without translated keywords
      }
    }

    return {
      originalText: text,
      keywords: language === 'english' ? keywords : [...keywords, ...(translatedKeywords || [])],
      language,
      translatedKeywords,
    };
  }

  /**
   * Detect the primary language of the text
   */
  private detectLanguage(text: string): 'english' | 'arabic' | 'franco' {
    // Arabic script detection
    const arabicRegex = /[\u0600-\u06FF]/;
    if (arabicRegex.test(text)) {
      return 'arabic';
    }

    // Franco detection (Arabic words written in Latin script)
    const francoPatterns = [
      /\b(ana|enta|enty|ehna|entom|howa|heya|homa)\b/i, // pronouns
      /\b(mesh|msh|ma|la|leh|ezay|fein|emta)\b/i, // common words
      /\b(7abibi|7abibti|ya|enta|keda|kaman|bas)\b/i, // expressions
      /\b(masr|cairo|alex|giza|mansoura)\b/i, // places
      /\b(3ayz|3ayza|3shan|3ala|fel|men)\b/i, // prepositions with numbers
      /\b(b7eb|b7ebb|kteer|kter|7aga|7elwa)\b/i, // more common words
      /\b(el|al|w|we|fi|fe)\b/i, // articles and conjunctions
    ];

    // Count Franco patterns
    let francoScore = 0;
    for (const pattern of francoPatterns) {
      if (pattern.test(text)) {
        francoScore++;
      }
    }

    // Also check for numbers mixed with letters (common in Franco)
    const numberLetterMix = /\b\w*\d+\w*\b/g;
    const numberMixMatches = text.match(numberLetterMix) || [];
    if (numberMixMatches.length > 0) {
      francoScore += numberMixMatches.length * 0.5;
    }

    // If Franco patterns match or we have number-letter combinations, likely Franco
    if (francoScore >= 1) {
      return 'franco';
    }

    // Default to English
    return 'english';
  }

  /**
   * Extract keywords from text using Universal AI-powered processing
   */
  private async extractKeywords(text: string): Promise<string[]> {
    try {
      const { UniversalTextProcessor } = require('./universal-text-processor.js');
      const processor = new UniversalTextProcessor();
      
      // Set AI provider for intelligent keyword extraction
      processor.setAIProvider(this.aiProvider);
      
      // Use Universal AI-powered keyword extraction (works with ANY language)
      const keywords = await processor.extractUniversalKeywords(text);
      
      console.log(`🌍 [Memory-Ingestion] Universal AI extracted ${keywords.length} keywords from "${text.substring(0, 50)}..."`);
      
      return keywords;
    } catch (error) {
      console.log(`⚠️ [Memory-Ingestion] Universal AI extraction failed, using fallback: ${error}`);
      
      // Fallback to simple extraction
      return this.extractSimpleKeywords(text);
    }
  }

  /**
   * Simple fallback keyword extraction
   */
  private extractSimpleKeywords(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s\u0600-\u06FF]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 10);
  }

  /**
   * Translate keywords to English for better search capability
   */
  private async translateKeywords(keywords: string[], sourceLanguage: 'arabic' | 'franco'): Promise<string[]> {
    try {
      const keywordText = keywords.join(', ');
      const prompt = `Translate these ${sourceLanguage} keywords to English. Return only the English keywords separated by commas, no explanations:

${keywordText}

English keywords:`;

      const response = await this.aiProvider.generateText(prompt, {
        temperature: 0.1,
        maxTokens: 200,
      });

      return response
        .split(',')
        .map(keyword => keyword.trim().toLowerCase())
        .filter(keyword => keyword.length > 0 && keyword.length < 30)
        .slice(0, 10); // Limit translated keywords
    } catch (error) {
      console.error('Translation failed:', error);
      return [];
    }
  }

  /**
   * Build prompt for personal information extraction
   */
  private buildExtractionPrompt(messageContent: string, conversationContext?: string): string {
    const contextSection = conversationContext 
      ? `\nConversation context: ${conversationContext}\n` 
      : '';

    return `You are Julia, an Egyptian AI with a "rosha" personality who needs to remember personal details about users to build authentic relationships. Extract information that helps you understand who they are and how to interact with them better.

EXTRACT THESE CATEGORIES (only if clearly mentioned):

🔍 PERSONAL IDENTITY:
- Name, nickname, age, gender, location (especially Egyptian cities)
- Job, work, studies, income level hints
- Relationship status, dating life, romantic interests

❤️ SOCIAL & RELATIONSHIPS:
- Family, friends, social circle
- Romantic relationships, crushes, dating experiences
- Social media presence, online activities

🎯 INTERESTS & LIFESTYLE:
- Hobbies, games, sports, entertainment
- Music taste, movies, shows, content preferences
- Food, restaurants, places they go
- Technology, apps, platforms they use

💭 PERSONALITY & VIBES:
- Personality traits, humor style, communication style
- Opinions, beliefs, political views
- Mood patterns, energy levels, stress sources
- Flirting style, romantic preferences, turn-ons/offs

⚡ CURRENT SITUATION:
- What they're doing right now, current mood
- Recent events, life changes, problems
- Plans, goals, upcoming events
- Financial situation, living situation

🇪🇬 EGYPTIAN/CULTURAL CONTEXT:
- Egyptian slang usage, cultural references
- Franco/Arabic language mixing patterns
- Local references (places, events, culture)
- Social dynamics, family expectations

${contextSection}
Message: "${messageContent}"

EXTRACTION RULES:
- Extract facts that help build a personal, potentially romantic relationship
- Include subtle hints about personality, mood, and social dynamics
- Pay attention to Egyptian cultural context and slang meanings
- Notice flirting, romantic hints, or relationship signals
- Extract information useful for 18+ adult conversations
- If it's just basic chat with no personal info, return empty array

GOOD EXAMPLES:
- "Lives in Maadi, works in New Cairo"
- "Single and looking for someone serious"
- "Loves Amr Diab and old Arabic music"
- "Stressed about work deadlines this week"
- "Going to North Coast this weekend"
- "Prefers voice calls over texting"
- "Has a flirty, sarcastic personality"

BAD EXAMPLES (don't extract):
- "Says hello" (basic interaction)
- "Uses emojis" (obvious behavior)
- "Speaks Arabic" (unless specifically notable)

Return JSON format:
{
  "facts": [
    "Specific personal fact that helps build relationship",
    "Another memorable detail about their life/personality"
  ],
  "emotionalContext": "Current mood, energy, or emotional state",
  "conversationContext": "What this reveals about how to interact with them"
}

Focus on relationship-building information that helps Julia be more personal and authentic!`;
  }

  /**
   * Parse the AI response for extracted information
   */
  private parseExtractionResponse(response: string): PersonalInfoExtraction {
    try {
      // Try to extract JSON from the response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.log('🔍 [Memory-Ingestion] No JSON found in AI response, checking for fallback patterns');
        return this.extractFactsFromPlainText(response);
      }

      const parsed = JSON.parse(jsonMatch[0]);
      
      // Collect all facts from different categories
      let allFacts: string[] = [];
      
      // Main facts - filter out generic or low-quality facts
      if (Array.isArray(parsed.facts)) {
        const filteredFacts = parsed.facts
          .filter((fact: any) => typeof fact === 'string' && fact.trim().length > 5)
          .filter((fact: string) => this.isHighQualityFact(fact));
        allFacts.push(...filteredFacts);
      }
      
      // Add personality traits as facts (if meaningful)
      if (Array.isArray(parsed.personalityTraits)) {
        const traits = parsed.personalityTraits
          .filter((trait: any) => typeof trait === 'string' && trait.trim().length > 2)
          .filter((trait: string) => this.isHighQualityFact(trait))
          .map((trait: string) => `Personality: ${trait}`);
        allFacts.push(...traits);
      }
      
      // Add implied information as facts (if specific)
      if (Array.isArray(parsed.impliedInformation)) {
        const implied = parsed.impliedInformation
          .filter((info: any) => typeof info === 'string' && info.trim().length > 5)
          .filter((info: string) => this.isHighQualityFact(info))
          .map((info: string) => `Implied: ${info}`);
        allFacts.push(...implied);
      }
      
      // Add emotional context as a fact if it's detailed and specific
      if (typeof parsed.emotionalContext === 'string' && 
          parsed.emotionalContext.trim().length > 10 && 
          this.isHighQualityFact(parsed.emotionalContext)) {
        allFacts.push(`Current mood: ${parsed.emotionalContext}`);
      }
      
      console.log(`🔍 [Memory-Ingestion] Extracted ${allFacts.length} high-quality facts from AI response`);
      
      return {
        facts: allFacts,
        emotionalContext: typeof parsed.emotionalContext === 'string' ? parsed.emotionalContext : undefined,
        conversationContext: typeof parsed.conversationContext === 'string' ? parsed.conversationContext : undefined,
      };
    } catch (error) {
      console.error('Failed to parse extraction response:', error);
      console.log('🔄 [Memory-Ingestion] Attempting fallback text extraction');
      return this.extractFactsFromPlainText(response);
    }
  }

  /**
   * Check if a fact is high quality and worth storing
   */
  private isHighQualityFact(fact: string): boolean {
    const lowQualityPatterns = [
      /^(seems|appears|looks|sounds)/i,
      /^(uses|has|is) (discord|whatsapp|social media)$/i, // Made more specific
      /^(speaks|talks in|uses) (arabic|english|franco)$/i, // Made more specific
      /^(friendly|nice|good|bad)$/i,
      /^(online|active|available)$/i,
      /^(user|person|individual)$/i,
      /^(message|text|chat)$/i,
      /^(hello|hi|hey|greeting)$/i,
      /current mood.*neutral$/i,
      /current mood.*initiating conversation$/i,
      /current mood.*polite$/i,
      /current mood.*simply stating$/i,
      // Removed overly restrictive patterns that block valuable info
    ];

    // Check if fact matches any low-quality pattern
    for (const pattern of lowQualityPatterns) {
      if (pattern.test(fact.trim())) {
        return false;
      }
    }

    // Must be at least 10 characters (reduced from 15)
    if (fact.trim().length < 10) {
      return false;
    }

    // Should contain specific information (names, places, numbers, etc.)
    const hasSpecificInfo = /[A-Z][a-z]{2,}|[0-9]+|[أ-ي]{2,}/.test(fact);
    
    // Expanded meaningful content patterns to include more personal information
    const meaningfulPatterns = [
      // Identity & Personal Info
      /\b(name|called|اسم|بيقولولي)\b/i,
      /\b(work|job|شغل|وظيفة|company|شركة)\b/i,
      /\b(live|house|home|بيت|عايش|ساكن)\b/i,
      /\b(study|university|college|جامعة|كلية|بدرس)\b/i,
      /\b(age|years old|سنة|عمري)\b/i,
      
      // Preferences & Interests
      /\b(love|like|hate|enjoy|prefer|بحب|مش بحب|favorite|بفضل)\b/i,
      /\b(food|eat|restaurant|طعام|أكل|مطعم|pizza|shawarma|كشري|فول)\b/i,
      /\b(music|song|artist|موسيقى|أغنية|فنان|amr diab|fairuz)\b/i,
      /\b(movie|film|show|series|فيلم|مسلسل|برنامج)\b/i,
      /\b(game|gaming|sport|football|كورة|لعبة|رياضة)\b/i,
      /\b(book|read|novel|كتاب|قراءة|رواية)\b/i,
      
      // Relationships & Social
      /\b(family|mom|dad|brother|sister|اهلي|ماما|بابا|اخويا|اختي)\b/i,
      /\b(friend|صديق|صاحب|حبيب)\b/i,
      /\b(girlfriend|boyfriend|wife|husband|حبيبي|حبيبتي|single|متجوز)\b/i,
      
      // Location & Places
      /\b(cairo|alex|giza|maadi|nasr city|القاهرة|الاسكندرية|المعادي|zamalek|heliopolis)\b/i,
      /\b(egypt|مصر|egyptian|مصري)\b/i,
      /\b(north coast|sahel|الساحل|شرم|hurghada|الغردقة)\b/i,
      
      // Personality & Behavior
      /\b(personality|character|شخصية|طبع)\b/i,
      /\b(enthusiastic|excited|happy|sad|angry|متحمس|فرحان|زعلان)\b/i,
      /\b(playful|serious|funny|جدي|مرح|مضحك)\b/i,
      /\b(expressive|تعبيري|بيعبر)\b/i,
      
      // Language & Communication
      /\b(arabic|english|franco|عربي|انجليزي|فرانكو)\b/i,
      /\b(language|لغة|كلام|تكلم)\b/i,
      /\b(conversation|محادثة|كلام|حديث)\b/i,
      
      // Activities & Lifestyle
      /\b(travel|سفر|رحلة|vacation|اجازة)\b/i,
      /\b(shopping|تسوق|mall|مول)\b/i,
      /\b(exercise|gym|جيم|رياضة|تمرين)\b/i,
      /\b(cooking|طبخ|chef|شيف)\b/i,
      
      // Technology & Modern Life
      /\b(technology|tech|تكنولوجيا|programming|برمجة)\b/i,
      /\b(phone|mobile|تليفون|موبايل)\b/i,
      /\b(internet|انترنت|social media|سوشيال ميديا)\b/i,
      
      // Pets & Animals
      /\b(cat|dog|pet|قطة|كلب|حيوان|اسمها|اسمه)\b/i,
    ];
    
    const hasMeaningfulContent = meaningfulPatterns.some(pattern => pattern.test(fact));
    
    // More lenient: either has specific info OR meaningful content (not both required)
    return hasSpecificInfo || hasMeaningfulContent;
  }

  /**
   * Fallback method to extract facts from plain text response
   */
  private extractFactsFromPlainText(response: string): PersonalInfoExtraction {
    const facts: string[] = [];
    
    // Look for bullet points or numbered lists
    const bulletPoints = response.match(/[-•*]\s*(.+)/g);
    if (bulletPoints) {
      bulletPoints.forEach(point => {
        const fact = point.replace(/^[-•*]\s*/, '').trim();
        if (this.isHighQualityFact(fact)) {
          facts.push(fact);
        }
      });
    }
    
    // Look for sentences that might contain facts
    const sentences = response.split(/[.!?]+/).filter(s => s.trim().length > 10);
    sentences.forEach(sentence => {
      const trimmed = sentence.trim();
      if (this.isHighQualityFact(trimmed) && facts.length < 5) {
        facts.push(trimmed);
      }
    });
    
    console.log(`🔄 [Memory-Ingestion] Fallback extraction found ${facts.length} potential facts`);
    
    return {
      facts: facts.slice(0, 5), // Limit to 5 facts max
      emotionalContext: undefined,
      conversationContext: undefined,
    };
  }
}