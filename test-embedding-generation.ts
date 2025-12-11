#!/usr/bin/env bun
/**
 * Test Embedding Generation
 * Test if embedding generation is working correctly
 */

import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testEmbeddingGeneration() {
  console.log('🔍 Testing Embedding Generation...\n');

  try {
    // Initialize AI provider
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    const testTexts = [
      'أنا اسمي كيرلس وبشتغل مطور برمجيات',
      'I love programming',
      'Hello world'
    ];
    
    for (const text of testTexts) {
      try {
        console.log(`\nTesting text: "${text}"`);
        
        const embedding = await aiProvider.generateEmbedding(text);
        
        console.log(`✅ Embedding generated successfully`);
        console.log(`📊 Embedding length: ${embedding.length}`);
        console.log(`📊 First 5 values: [${embedding.slice(0, 5).map(v => v.toFixed(3)).join(', ')}]`);
        console.log(`📊 Data type: ${typeof embedding[0]}`);
        
        // Check if all values are numbers
        const allNumbers = embedding.every(v => typeof v === 'number' && !isNaN(v));
        console.log(`📊 All values are valid numbers: ${allNumbers}`);
        
      } catch (error) {
        console.error(`❌ Embedding generation failed for "${text}":`, error);
      }
    }
    
    console.log('\n🎯 Embedding Generation Test Complete!');
    
  } catch (error) {
    console.error('❌ Test setup failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testEmbeddingGeneration();
}