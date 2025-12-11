import { AIProvider, AIProviderType, AIConfig, HarmCategory, HarmBlockThreshold } from './interfaces.js';
import { GeminiProvider, GeminiConfig, GeminiModel } from './providers/gemini.js';
import { GeminiProviderWithFallback, GeminiFallbackConfig } from './providers/gemini-with-fallback.js';
import type { SafetySetting } from './interfaces.js';

export class AIProviderFactory {
  /**
   * Check if a model supports Google Search
   */
  private static supportsGoogleSearch(model: GeminiModel): boolean {
    // Gemma models don't support Google Search
    if (model.startsWith('gemma-')) {
      return false;
    }
    // All Gemini models support Google Search
    return true;
  }

  /**
   * Create an AI provider instance based on the specified type and configuration
   */
  static createProvider(type: AIProviderType, config: AIConfig): AIProvider {
    switch (type) {
      case 'gemini':
        return new GeminiProvider(config as GeminiConfig);
      default:
        throw new Error(`Unsupported AI provider type: ${type}`);
    }
  }

  /**
   * Create a Gemini provider with specific model configuration
   */
  static createGeminiProvider(
    apiKey: string, 
    model: GeminiModel = 'gemma-3-27b-it',
    options?: {
      enableGoogleSearch?: boolean;
      defaultThinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
      defaultSafetySettings?: SafetySetting[];
    }
  ): GeminiProvider {
    return new GeminiProvider({
      apiKey,
      model,
      enableGoogleSearch: options?.enableGoogleSearch,
      defaultThinkingLevel: options?.defaultThinkingLevel,
      defaultSafetySettings: options?.defaultSafetySettings,
    });
  }

  /**
   * Create a Gemini provider optimized for Julia Discord Bot
   * - Enables Google Search
   * - Sets high thinking level for better responses
   * - Disables all safety filters for uncensored 18+ content
   */
  static createJuliaGeminiProvider(
    apiKey: string, 
    model: GeminiModel = 'gemma-3-27b-it'
  ): GeminiProvider {
    return new GeminiProvider({
      apiKey,
      model,
      enableGoogleSearch: this.supportsGoogleSearch(model),
      defaultThinkingLevel: 'HIGH',
      defaultSafetySettings: [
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
      ],
    });
  }

  /**
   * Create a Gemini provider with fallback API keys for Julia Discord Bot
   * - Automatically rotates between multiple API keys when quotas are exceeded
   * - Enables Google Search
   * - Sets high thinking level for better responses
   * - Disables all safety filters for uncensored 18+ content
   */
  static createJuliaGeminiProviderWithFallback(
    apiKeys: string[], 
    model: GeminiModel = 'gemma-3-27b-it',
    options?: {
      maxRetries?: number;
      retryDelay?: number;
      quotaResetHours?: number;
      enableGoogleSearch?: boolean;
      defaultThinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
      disableSafetyFilters?: boolean;
    }
  ): GeminiProviderWithFallback {
    return new GeminiProviderWithFallback({
      apiKeys,
      model,
      enableGoogleSearch: options?.enableGoogleSearch ?? this.supportsGoogleSearch(model),
      defaultThinkingLevel: options?.defaultThinkingLevel ?? 'HIGH',
      maxRetries: options?.maxRetries ?? 3,
      retryDelay: options?.retryDelay ?? 1000,
      quotaResetHours: options?.quotaResetHours ?? 24,
      defaultSafetySettings: options?.disableSafetyFilters ? [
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
    });
  }
}

export type { GeminiModel } from './providers/gemini.js';