/**
 * Keyword Detector Implementation
 * Handles detection of trigger keywords in messages with configurable word lists
 */

import type { KeywordDetector } from './interfaces.js';

export class KeywordDetectorImpl implements KeywordDetector {
  private triggerKeywords: Set<string>;
  private keywordPatterns: RegExp[];

  constructor(initialKeywords: string[] = []) {
    this.triggerKeywords = new Set(initialKeywords.map(k => k.toLowerCase()));
    this.keywordPatterns = [];
    this.buildPatterns();
  }

  /**
   * Check if message contains trigger keywords
   */
  detectKeywords(message: string): string[] {
    const normalizedMessage = this.normalizeMessage(message);
    const detectedKeywords: string[] = [];

    // Check against individual keywords
    for (const keyword of this.triggerKeywords) {
      if (this.messageContainsKeyword(normalizedMessage, keyword)) {
        detectedKeywords.push(keyword);
      }
    }

    // Check against regex patterns for more complex matching
    for (const pattern of this.keywordPatterns) {
      const matches = normalizedMessage.match(pattern);
      if (matches) {
        detectedKeywords.push(...matches.filter(match => match));
      }
    }

    return [...new Set(detectedKeywords)]; // Remove duplicates
  }

  /**
   * Check if message has any keywords
   */
  hasKeywords(message: string): boolean {
    return this.detectKeywords(message).length > 0;
  }

  /**
   * Add new trigger keywords
   */
  addKeywords(keywords: string[]): void {
    for (const keyword of keywords) {
      this.triggerKeywords.add(keyword.toLowerCase());
    }
    this.buildPatterns();
  }

  /**
   * Get current keyword list
   */
  getKeywords(): string[] {
    return Array.from(this.triggerKeywords);
  }

  /**
   * Remove keywords from the trigger list
   */
  removeKeywords(keywords: string[]): void {
    for (const keyword of keywords) {
      this.triggerKeywords.delete(keyword.toLowerCase());
    }
    this.buildPatterns();
  }

  /**
   * Clear all keywords
   */
  clearKeywords(): void {
    this.triggerKeywords.clear();
    this.keywordPatterns = [];
  }

  /**
   * Normalize message for consistent keyword matching
   */
  private normalizeMessage(message: string): string {
    return message
      .toLowerCase()
      .replace(/[^\w\s\u0600-\u06FF]/g, ' ') // Keep Arabic characters and word characters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  /**
   * Check if message contains a specific keyword with word boundary consideration
   */
  private messageContainsKeyword(normalizedMessage: string, keyword: string): boolean {
    // For Arabic/Franco text, use simple contains check
    if (this.containsArabicOrFranco(keyword)) {
      return normalizedMessage.includes(keyword);
    }

    // For English words, use word boundary matching
    const wordBoundaryPattern = new RegExp(`\\b${this.escapeRegExp(keyword)}\\b`, 'i');
    return wordBoundaryPattern.test(normalizedMessage);
  }

  /**
   * Check if text contains Arabic characters or Franco patterns
   */
  private containsArabicOrFranco(text: string): boolean {
    // Arabic Unicode range: \u0600-\u06FF
    const arabicPattern = /[\u0600-\u06FF]/;
    
    // Common Franco patterns (numbers used as letters)
    const francoPattern = /[0-9]/;
    
    return arabicPattern.test(text) || francoPattern.test(text);
  }

  /**
   * Escape special regex characters
   */
  private escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Build regex patterns for complex keyword matching
   */
  private buildPatterns(): void {
    this.keywordPatterns = [];
    
    // Add patterns for common variations and typos
    // This can be extended for more sophisticated matching
    for (const keyword of this.triggerKeywords) {
      if (keyword.length > 3) {
        // Create pattern for common typos (optional character variations)
        const flexiblePattern = this.createFlexiblePattern(keyword);
        if (flexiblePattern) {
          this.keywordPatterns.push(flexiblePattern);
        }
      }
    }
  }

  /**
   * Create flexible regex pattern for keyword variations
   */
  private createFlexiblePattern(keyword: string): RegExp | null {
    try {
      // For now, just create a simple pattern
      // This can be enhanced for more sophisticated matching
      const escaped = this.escapeRegExp(keyword);
      return new RegExp(`\\b${escaped}\\b`, 'i');
    } catch (error) {
      console.warn(`Failed to create pattern for keyword: ${keyword}`, error);
      return null;
    }
  }

  /**
   * Get statistics about keyword detection
   */
  getStats(): { totalKeywords: number; arabicKeywords: number; englishKeywords: number } {
    let arabicKeywords = 0;
    let englishKeywords = 0;

    for (const keyword of this.triggerKeywords) {
      if (this.containsArabicOrFranco(keyword)) {
        arabicKeywords++;
      } else {
        englishKeywords++;
      }
    }

    return {
      totalKeywords: this.triggerKeywords.size,
      arabicKeywords,
      englishKeywords
    };
  }
}