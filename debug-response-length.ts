#!/usr/bin/env node

/**
 * Debug script to test response length and completeness
 */

import { AIProcessor } from './src/ai/processor.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { PersonalitySystem } from './src/ai/personality.js';
import { SleepModeManager } from './src/ai/sleep-mode-manager.js';
import { botConfig } from './src/config.js';

async function testResponseLength() {
  console.log('🔍 Testing response length and completeness...\n');

  // Create AI processor
  const aiProvider = AIProviderFactory.createJuliaGeminiProvider(botConfig.ai.gemini.apiKeys);
  const personalitySystem = new PersonalitySystem();
  const sleepModeManager = new SleepModeManager();
  const aiProcessor = new AIProcessor(aiProvider, personalitySystem, sleepModeManager);

  // Test cases
  const testCases = [
    {
      message: "hey julia, how are you?",
      context: { userRelationshipStatus: 'Stranger' as const },
      description: "Stranger relationship (previously would trigger shouldBeShort)"
    },
    {
      message: "ya 3am mesh wa",
      context: { userRelationshipStatus: 'Friend' as const },
      description: "Arabic message that was getting cut off"
    },
    {
      message: "tell me a story",
      context: { 
        userRelationshipStatus: 'Friend' as const,
        currentTime: new Date('2024-12-11T02:00:00+02:00') // 2 AM Cairo time (sleep time)
      },
      description: "Sleep time (previously would trigger shouldBeShort)"
    }
  ];

  for (const testCase of testCases) {
    console.log(`\n📝 Testing: ${testCase.description}`);
    console.log(`   Message: "${testCase.message}"`);
    
    try {
      const response = await aiProcessor.generatePersonalityResponse(testCase.message, testCase.context);
      console.log(`   ✅ Response: "${response}"`);
      console.log(`   📏 Length: ${response.length} characters`);
      
      // Check if response seems complete (not cut off mid-sentence)
      const seemsComplete = !response.endsWith(' ') && (
        response.endsWith('.') || 
        response.endsWith('!') || 
        response.endsWith('?') || 
        response.endsWith('😊') || 
        response.endsWith('😂') || 
        response.endsWith('❤️') ||
        response.includes('...')
      );
      
      console.log(`   🎯 Seems complete: ${seemsComplete ? '✅' : '❌'}`);
      
    } catch (error) {
      console.error(`   ❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

// Run the test
testResponseLength().catch(console.error);