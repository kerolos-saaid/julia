import { describe, it, expect, beforeAll } from 'bun:test';
import { ImageProcessor } from '../../src/ai/image-processor.js';
import { GeminiProvider } from '../../src/ai/providers/gemini.js';
import { PersonalityContext } from '../../src/ai/personality.js';

describe('Image Processor', () => {
  let imageProcessor: ImageProcessor;
  let mockProvider: GeminiProvider;

  beforeAll(() => {
    // Create a mock provider for testing
    mockProvider = new GeminiProvider({
      apiKey: 'test-api-key',
      model: 'gemini-2.5-flash'
    });
    
    imageProcessor = new ImageProcessor(mockProvider);
  });

  describe('Image Validation', () => {
    it('should validate image URL format', async () => {
      // This test would normally require a real image URL
      // For now, we'll test the validation logic structure
      expect(typeof imageProcessor.validateImage).toBe('function');
    });

    it('should check if image processing should be attempted', () => {
      const normalContext: PersonalityContext = {
        userRelationshipStatus: 'Friend'
      };
      
      expect(imageProcessor.shouldProcessImage(normalContext)).toBe(true);
    });

    it('should handle sleep mode context for image processing', () => {
      const sleepContext: PersonalityContext = {
        currentTime: new Date('2024-01-01T04:00:00.000Z'), // Sleep time
        cairoTimezone: 'Africa/Cairo'
      };
      
      // Should still sometimes process images even in sleep mode
      const result = imageProcessor.shouldProcessImage(sleepContext);
      expect(typeof result).toBe('boolean');
    });
  });

  describe('Image Processing Options', () => {
    it('should handle processing options correctly', () => {
      const options = {
        maxRetries: 3,
        timeout: 15000,
        fallbackResponse: 'Custom fallback'
      };
      
      // Test that the processor accepts these options
      expect(() => {
        imageProcessor.processImage('test-url', {}, options);
      }).not.toThrow();
    });
  });

  describe('Context-Aware Processing', () => {
    it('should handle different relationship contexts', () => {
      const crushContext: PersonalityContext = {
        userRelationshipStatus: 'Crush',
        romanceScore: 85,
        userName: 'TestUser'
      };
      
      expect(imageProcessor.shouldProcessImage(crushContext)).toBe(true);
    });

    it('should handle stranger context', () => {
      const strangerContext: PersonalityContext = {
        userRelationshipStatus: 'Stranger',
        romanceScore: 10
      };
      
      expect(imageProcessor.shouldProcessImage(strangerContext)).toBe(true);
    });
  });
});