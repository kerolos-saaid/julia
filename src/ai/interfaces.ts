/**
 * AI Provider Interface Architecture
 * Provides abstraction layer for different AI model providers
 */

import type { SafetySetting } from '@google/generative-ai';

export interface GenerationOptions {
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  stopSequences?: string[];
  enableGoogleSearch?: boolean;
  thinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  safetySettings?: SafetySetting[];
}

// Re-export types from Google Generative AI for convenience
export { HarmCategory, HarmBlockThreshold } from '@google/generative-ai';
export type { SafetySetting } from '@google/generative-ai';

export interface AIProvider {
  /**
   * Generate text response from a prompt
   */
  generateText(prompt: string, options?: GenerationOptions): Promise<string>;
  
  /**
   * Generate text response from a prompt with image input
   */
  generateTextWithImage(prompt: string, imageUrl: string, options?: GenerationOptions): Promise<string>;
  
  /**
   * Generate text embeddings for vector storage
   */
  generateEmbedding(text: string): Promise<number[]>;
}

export interface AIConfig {
  apiKey: string;
  model?: string;
}

export type AIProviderType = 'gemini';