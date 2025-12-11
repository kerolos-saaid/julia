import { describe, it, expect } from 'bun:test';
import { PersonalityPromptSystem, PersonalityContext } from '../../src/ai/personality.js';

describe('Personality Prompt System', () => {
  const personalitySystem = new PersonalityPromptSystem();

  describe('Basic Prompt Generation', () => {
    it('should generate base personality prompt', () => {
      const prompt = personalitySystem.generatePrompt('Hello Julia');
      
      expect(prompt).toContain('جوليا');
      expect(prompt).toContain('مصرية');
      expect(prompt).toContain('لمضة');
      expect(prompt).toContain('Hello Julia');
    });

    it('should include relationship context when provided', () => {
      const context: PersonalityContext = {
        userName: 'TestUser',
        userRelationshipStatus: 'Crush',
        romanceScore: 80
      };
      
      const prompt = personalitySystem.generatePrompt('How are you?', context);
      
      expect(prompt).toContain('TestUser');
      expect(prompt).toContain('80');
      expect(prompt).toContain('دلع');
    });
  });

  describe('Sleep Mode Detection', () => {
    it('should detect sleep time correctly', () => {
      // Create a date in Cairo sleep hours (6 AM Cairo time)
      const sleepTime = new Date('2024-01-01T04:00:00.000Z'); // 6 AM Cairo = 4 AM UTC
      
      const context: PersonalityContext = {
        currentTime: sleepTime,
        cairoTimezone: 'Africa/Cairo'
      };
      
      const prompt = personalitySystem.generatePrompt('Hello', context);
      expect(prompt).toContain('مود النوم');
    });

    it('should not activate sleep mode during active hours', () => {
      // Create a date outside sleep hours (2 PM Cairo time)
      const activeTime = new Date('2024-01-01T12:00:00.000Z'); // 2 PM Cairo = 12 PM UTC
      
      const context: PersonalityContext = {
        currentTime: activeTime,
        cairoTimezone: 'Africa/Cairo'
      };
      
      const prompt = personalitySystem.generatePrompt('Hello', context);
      expect(prompt).not.toContain('SLEEP MODE ACTIVE');
    });
  });

  describe('Response Options', () => {
    it('should return appropriate response options for different contexts', () => {
      const strangerContext: PersonalityContext = {
        userRelationshipStatus: 'Stranger'
      };
      
      const options = personalitySystem.getResponseOptions(strangerContext);
      expect(options.shouldBeShort).toBe(true);
      expect(typeof options.temperature).toBe('number');
    });

    it('should handle high romance context', () => {
      const crushContext: PersonalityContext = {
        userRelationshipStatus: 'Crush',
        romanceScore: 85
      };
      
      const options = personalitySystem.getResponseOptions(crushContext);
      expect(options.temperature).toBe(0.9);
    });
  });

  describe('Bot Deflection', () => {
    it('should generate bot deflection prompt', () => {
      const deflection = personalitySystem.generateBotDeflectionPrompt();
      
      expect(deflection).toContain('deflection');
      expect(deflection).toContain('روح شوفلك حياة');
    });
  });

  describe('Image Prompts', () => {
    it('should generate image analysis prompt with personality', () => {
      const context: PersonalityContext = {
        userRelationshipStatus: 'Friend'
      };
      
      const imagePrompt = personalitySystem.generateImagePrompt('Analyze this image', context);
      
      expect(imagePrompt).toContain('جوليا');
      expect(imagePrompt).toContain('تحليل صورة');
      expect(imagePrompt).toContain('Analyze this image');
    });
  });
});