#!/usr/bin/env bun

/**
 * Debug Memory Context Integration
 * Test if memories are properly passed to the personality system
 */

import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { AIProcessor } from './src/ai/processor.js';
import { PersonalityPromptSystem } from './src/ai/personality.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testMemoryContextIntegration() {
  console.log('🧠 Testing Memory Context Integration...');
  
  const testUserId = '286988410747355138';
  const testMessage = 'إيه اللي تعرفيه عني؟';
  
  try {
    // 1. Create AI provider
    console.log('\n1. Creating AI provider...');
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    // 2. Create database integration
    console.log('2. Creating database integration...');
    const databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    
    // 3. Create AI processor with database integration
    console.log('3. Creating AI processor...');
    const aiProcessor = new AIProcessor(aiProvider, undefined, undefined, undefined, databaseIntegration);
    
    // 4. Create personality system
    console.log('4. Creating personality system...');
    const personalitySystem = new PersonalityPromptSystem();
    
    // 5. Test memory retrieval
    console.log('\n5. Testing memory retrieval...');
    const memories = await databaseIntegration.retrieveUserMemories(testUserId, testMessage, 5);
    console.log(`   📊 Retrieved ${memories.length} memories`);
    
    if (memories.length > 0) {
      memories.forEach((memory, index) => {
        console.log(`   ${index + 1}. ${memory.content}`);
        console.log(`      Keywords: ${memory.keywords.join(', ')}`);
        console.log(`      Created: ${memory.createdAt.toISOString()}`);
      });
    }
    
    // 6. Test personality context with memories
    console.log('\n6. Testing personality context with memories...');
    const personalityContext = {
      userRelationshipStatus: 'Friend' as const,
      romanceScore: 50,
      recentMemories: memories,
      baseResponseProbability: 1.0
    };
    
    // 7. Generate prompt with memories
    console.log('7. Generating prompt with memories...');
    const prompt = personalitySystem.generatePrompt(testMessage, personalityContext);
    
    console.log('\n📝 Generated Prompt:');
    console.log('=' .repeat(80));
    console.log(prompt);
    console.log('=' .repeat(80));
    
    // 8. Check if memories are in the prompt
    const hasMemoriesInPrompt = prompt.includes('RELEVANT MEMORIES') || prompt.includes('Memory');
    console.log(`\n🔍 Memories in prompt: ${hasMemoriesInPrompt ? '✅ YES' : '❌ NO'}`);
    
    // 9. Test with forced full prompt
    console.log('\n9. Testing with forced full prompt...');
    const forcedContext = {
      ...personalityContext,
      useCondensedPrompt: false // Force full prompt
    };
    
    const fullPrompt = personalitySystem.generatePrompt(testMessage, forcedContext);
    
    console.log('\n📝 Forced Full Prompt:');
    console.log('=' .repeat(80));
    console.log(fullPrompt);
    console.log('=' .repeat(80));
    
    const hasMemoriesInFullPrompt = fullPrompt.includes('RELEVANT MEMORIES') || fullPrompt.includes('Memory');
    console.log(`\n🔍 Memories in full prompt: ${hasMemoriesInFullPrompt ? '✅ YES' : '❌ NO'}`);
    
    // 10. Test actual AI response generation
    console.log('\n10. Testing actual AI response generation...');
    const response = await aiProcessor.generateResponseWithContext(
      testMessage,
      testUserId,
      {
        baseResponseProbability: 1.0,
        useCondensedPrompt: false // Force full prompt to include memories
      }
    );
    
    console.log(`\n🤖 Generated Response: "${response}"`);
    
    // 11. Check if response references memories
    const referencesMemories = memories.some(memory => 
      response.includes(memory.content.substring(0, 20)) ||
      memory.keywords.some(keyword => response.toLowerCase().includes(keyword.toLowerCase()))
    );
    
    console.log(`🔍 Response references memories: ${referencesMemories ? '✅ YES' : '❌ NO'}`);
    
    console.log('\n🎯 Memory Context Integration Test Complete!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testMemoryContextIntegration();