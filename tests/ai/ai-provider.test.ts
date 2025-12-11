import { describe, it, expect, beforeAll } from 'bun:test';
import { AIProviderFactory, GeminiProvider, AIProcessor } from '../../src/ai/index.js';

describe('AI Provider Interface Architecture', () => {
  describe('AIProviderFactory', () => {
    it('should create a Gemini provider with valid configuration', () => {
      const provider = AIProviderFactory.createGeminiProvider('test-api-key', 'gemini-2.5-flash');
      expect(provider).toBeInstanceOf(GeminiProvider);
    });

    it('should create provider using factory method', () => {
      const provider = AIProviderFactory.createProvider('gemini', {
        apiKey: 'test-api-key',
        model: 'gemini-2.5-flash'
      });
      expect(provider).toBeInstanceOf(GeminiProvider);
    });

    it('should throw error for unsupported provider type', () => {
      expect(() => {
        // @ts-expect-error - Testing invalid provider type
        AIProviderFactory.createProvider('invalid', { apiKey: 'test' });
      }).toThrow('Unsupported AI provider type: invalid');
    });
  });

  describe('GeminiProvider', () => {
    it('should throw error when API key is missing', () => {
      expect(() => {
        new GeminiProvider({ apiKey: '', model: 'gemini-2.5-flash' });
      }).toThrow('Gemini API key is required');
    });

    it('should create provider with valid configuration', () => {
      const provider = new GeminiProvider({
        apiKey: 'test-api-key',
        model: 'gemini-2.5-flash'
      });
      expect(provider).toBeInstanceOf(GeminiProvider);
    });
  });

  describe('AIProcessor', () => {
    it('should create processor with custom provider', () => {
      const provider = new GeminiProvider({
        apiKey: 'test-api-key',
        model: 'gemini-2.5-flash'
      });
      const processor = new AIProcessor(provider);
      expect(processor.getProvider()).toBe(provider);
    });

    it('should have methods for text generation, image processing, and embeddings', () => {
      const provider = new GeminiProvider({
        apiKey: 'test-api-key',
        model: 'gemini-2.5-flash'
      });
      const processor = new AIProcessor(provider);
      
      expect(typeof processor.generateResponse).toBe('function');
      expect(typeof processor.processImage).toBe('function');
      expect(typeof processor.generateEmbedding).toBe('function');
      expect(typeof processor.generateJuliaResponse).toBe('function');
      expect(typeof processor.generatePersonalityResponse).toBe('function');
      expect(typeof processor.generateBotDeflection).toBe('function');
      expect(typeof processor.processImageWithPersonality).toBe('function');
      expect(typeof processor.generateAdaptiveResponse).toBe('function');
      expect(typeof processor.selectModelForComplexity).toBe('function');
      expect(typeof processor.analyzeMessageComplexity).toBe('function');
    });
  });

  describe('Julia-Optimized Features', () => {
    it('should create Julia-optimized provider with correct settings', () => {
      const provider = AIProviderFactory.createJuliaGeminiProvider('test-api-key', 'gemini-2.5-flash');
      expect(provider).toBeInstanceOf(GeminiProvider);
    });

    it('should create provider with Google Search enabled', () => {
      const provider = AIProviderFactory.createGeminiProvider('test-api-key', 'gemini-2.5-flash', {
        enableGoogleSearch: true,
        defaultThinkingLevel: 'HIGH'
      });
      expect(provider).toBeInstanceOf(GeminiProvider);
    });
  });
});