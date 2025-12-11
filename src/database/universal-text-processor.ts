/**
 * Universal AI-Powered Text Processor
 * Uses AI to handle ANY language by translating to English for universal keyword matching
 * Much simpler and more powerful than language-specific normalizers
 */

import { AIProvider } from '../ai/interfaces.js';

export interface UniversalKeywordResult {
  originalKeywords: string[];
  englishKeywords: string[];
  confidence: number;
  detectedLanguage: string;
}

export interface UniversalSimilarityResult {
  similarity: number;
  confidence: number;
  reasoning?: string;
}

export class UniversalTextProcessor {
  private aiProvider?: AIProvider;

  /**
   * Set AI provider for intelligent processing
   */
  setAIProvider(aiProvider: AIProvider): void {
    this.aiProvider = aiProvider;
  }

  /**
   * Universal keyword extraction - works with ANY language
   * Extracts keywords and translates them to English for universal matching
   */
  async extractUniversalKeywords(text: string): Promise<string[]> {
    if (!this.aiProvider) {
      throw new Error('AI provider not set');
    }

    try {
      const result = await this.extractKeywordsWithTranslation(text);
      
      // Combine original and English keywords for maximum coverage
      const allKeywords = [
        ...result.originalKeywords,
        ...result.englishKeywords
      ];

      // Remove duplicates and return
      return [...new Set(allKeywords)].slice(0, 15);
    } catch (error) {
      console.log(`⚠️ [Universal-Processor] AI extraction failed: ${error}`);
      return this.extractSimpleKeywords(text);
    }
  }

  /**
   * AI-powered keyword extraction with translation
   */
  private async extractKeywordsWithTranslation(text: string): Promise<UniversalKeywordResult> {
    const prompt = `Extract keywords from this text and translate them to English. Handle ANY language (Arabic, Franco/Arabizi, English, etc.).

Text: "${text}"

Instructions:
1. Extract the most important keywords (ignore stop words, articles, pronouns)
2. If the text is in Arabic/Franco/other languages, provide English translations
3. MUST include variations, synonyms, and RELATED CATEGORY WORDS
4. For Franco (Arabizi), convert to both Arabic and English
5. CRITICAL: Always include category/context words in the main output

MANDATORY CATEGORY RULES:
- Food items (جبنة, zeitoun, etc.) → MUST include: اكل, food, eat, طعام
- Memory/thinking (faker, فاكر) → MUST include: memory, ذاكرة, think, تفكير
- Objects → MUST include their category (e.g., cheese → dairy, لبن)

ARABIC GRAMMAR RULES (CRITICAL):
- Remove definite article "ال": الجبنة → جبنة, الزيتون → زيتون
- Include singular/plural forms: جبنة ↔ أجبان, زيتونة ↔ زيتون
- Include verb conjugations: بحب → أحب → يحب → تحب → حب
- Remove attached pronouns: فاكرها → فاكر, بحبها → بحب
- Include root forms: فاكر → فكر → ذكر, بحب → حب → محبة

Examples:
- "الجبنة" → ORIGINAL: جبنة, أجبان, اكل, لبن | ENGLISH: cheese, cheeses, food, dairy
- "بحب" → ORIGINAL: بحب, أحب, يحب, حب, محبة | ENGLISH: love, like, loves, loving
- "فاكرها" → ORIGINAL: فاكر, فاكرة, فكر, ذكر, ذاكرة | ENGLISH: remember, recall, think, memory

Format your response EXACTLY as:
ORIGINAL: keyword1, keyword2, keyword3, اكل, category_word
ENGLISH: english1, english2, english3, food, eat, category_word
LANGUAGE: detected_language

Example:
Text: "faker zeitoun"
ORIGINAL: faker, zeitoun, feker, فاكر, زيتون
ENGLISH: remember, olive, recall, think, olives
LANGUAGE: franco-arabic`;

    const response = await this.aiProvider!.generateText(prompt);
    
    return this.parseKeywordResponse(response, text);
  }

  /**
   * Parse AI response for keywords
   */
  private parseKeywordResponse(response: string, originalText: string): UniversalKeywordResult {
    const lines = response.split('\n').map(line => line.trim());
    
    let originalKeywords: string[] = [];
    let englishKeywords: string[] = [];
    let detectedLanguage = 'unknown';

    for (const line of lines) {
      if (line.startsWith('ORIGINAL:')) {
        originalKeywords = line.replace('ORIGINAL:', '').split(',').map(k => k.trim()).filter(k => k.length > 0);
      } else if (line.startsWith('ENGLISH:')) {
        englishKeywords = line.replace('ENGLISH:', '').split(',').map(k => k.trim()).filter(k => k.length > 0);
      } else if (line.startsWith('LANGUAGE:')) {
        detectedLanguage = line.replace('LANGUAGE:', '').trim();
      }
    }

    // If parsing failed, try simple extraction
    if (originalKeywords.length === 0 && englishKeywords.length === 0) {
      const simpleKeywords = response.split(/[،,\n]/).map(k => k.trim()).filter(k => k.length > 1);
      originalKeywords = simpleKeywords.slice(0, 8);
      englishKeywords = simpleKeywords.slice(0, 8);
    }

    return {
      originalKeywords,
      englishKeywords,
      confidence: (originalKeywords.length + englishKeywords.length) > 0 ? 0.9 : 0.1,
      detectedLanguage
    };
  }

  /**
   * Universal similarity calculation using English translation
   */
  async calculateUniversalSimilarity(queryKeywords: string[], storedKeywords: string[]): Promise<number> {
    if (!this.aiProvider) {
      return this.calculateSimpleSimilarity(queryKeywords, storedKeywords);
    }

    try {
      const result = await this.calculateSimilarityWithAI(queryKeywords, storedKeywords);
      return result.similarity;
    } catch (error) {
      console.log(`⚠️ [Universal-Processor] AI similarity failed: ${error}`);
      return this.calculateSimpleSimilarity(queryKeywords, storedKeywords);
    }
  }

  /**
   * AI-powered universal similarity calculation
   */
  private async calculateSimilarityWithAI(queryKeywords: string[], storedKeywords: string[]): Promise<UniversalSimilarityResult> {
    const prompt = `Compare these two sets of keywords and calculate similarity. Handle ANY language mixing (Arabic, Franco, English, etc.).

Query Keywords: [${queryKeywords.join(', ')}]
Stored Keywords: [${storedKeywords.join(', ')}]

Consider:
- Direct matches (exact same words)
- Translations (faker = فاكر = remember)
- Synonyms (olive = زيتون = zeitoun)
- Related concepts (pickle = مخلل = makhall)
- Language variations (Franco/Arabizi = Arabic = English)

Rate similarity from 0.0 to 1.0:
- 1.0 = Perfect match or clear translations
- 0.8-0.9 = Strong similarity/synonyms
- 0.5-0.7 = Related concepts
- 0.2-0.4 = Weak relation
- 0.0 = No relation

Respond with just the number (e.g., 0.8):`;

    const response = await this.aiProvider!.generateText(prompt);
    
    // Parse numeric response
    const match = response.match(/(\d+\.?\d*)/);
    const similarity = match && match[1] ? Math.min(1.0, Math.max(0.0, parseFloat(match[1]))) : 0.0;

    return {
      similarity,
      confidence: similarity > 0 ? 0.9 : 0.1,
      reasoning: response.trim()
    };
  }

  /**
   * Simple fallback keyword extraction
   */
  private extractSimpleKeywords(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s\u0600-\u06FF]/g, ' ') // Keep Arabic and Latin characters
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 10);
  }

  /**
   * Simple fallback similarity calculation
   */
  private calculateSimpleSimilarity(queryKeywords: string[], storedKeywords: string[]): number {
    if (queryKeywords.length === 0 || storedKeywords.length === 0) {
      return 0;
    }

    let matches = 0;
    const lowerQuery = queryKeywords.map(k => k.toLowerCase());
    const lowerStored = storedKeywords.map(k => k.toLowerCase());

    for (const queryKeyword of lowerQuery) {
      for (const storedKeyword of lowerStored) {
        if (queryKeyword === storedKeyword) {
          matches += 1.0;
        } else if (queryKeyword.includes(storedKeyword) || storedKeyword.includes(queryKeyword)) {
          matches += 0.7;
        }
      }
    }

    return Math.min(1.0, matches / queryKeywords.length);
  }

  /**
   * Detect if AI processing is available
   */
  isAIAvailable(): boolean {
    return this.aiProvider !== undefined;
  }

  /**
   * Get processing stats for debugging
   */
  getProcessingStats(): { aiAvailable: boolean; provider: string } {
    return {
      aiAvailable: this.isAIAvailable(),
      provider: this.aiProvider ? 'Gemini' : 'None'
    };
  }
}