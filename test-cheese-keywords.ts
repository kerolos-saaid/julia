#!/usr/bin/env bun

/**
 * Test Cheese Keywords Extraction
 * Test the improved Universal Text Processor with "انا بحب الجبنة"
 */

import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testCheeseKeywords() {
  console.log('🧀 Testing Cheese Keywords Extraction');
  console.log('Testing: "انا بحب الجبنة"\n');
  
  try {
    // Setup AI provider
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );
    
    // Setup Universal Text Processor
    const { UniversalTextProcessor } = require('./src/database/universal-text-processor.js');
    const processor = new UniversalTextProcessor();
    processor.setAIProvider(aiProvider);
    
    // Test the Arabic text
    const text = "انا بحب الجبنة";
    console.log(`🔍 Processing: "${text}"`);
    
    const keywords = await processor.extractUniversalKeywords(text);
    
    console.log(`\n🌍 Universal Keywords (${keywords.length} total):`);
    console.log(`[${keywords.join(', ')}]`);
    
    // Check for food-related keywords
    const foodKeywords = keywords.filter(k => 
      k.includes('food') || k.includes('اكل') || k.includes('eat') || 
      k.includes('dairy') || k.includes('لبن') || k.includes('cuisine')
    );
    
    console.log(`\n🍽️ Food-related keywords found (${foodKeywords.length}):`);
    console.log(`[${foodKeywords.join(', ')}]`);
    
    if (foodKeywords.length > 0) {
      console.log('\n✅ SUCCESS! Now includes food-related context words');
    } else {
      console.log('\n❌ STILL MISSING food-related context words');
    }
    
    // Test similarity with food queries
    console.log('\n🔗 Testing similarity with food queries:');
    
    const foodQueries = ['food', 'اكل', 'eat', 'dairy', 'لبن'];
    
    for (const query of foodQueries) {
      const similarity = await processor.calculateUniversalSimilarity([query], keywords);
      console.log(`   "${query}" → ${similarity.toFixed(3)} ${similarity >= 0.5 ? '✅' : '❌'}`);
    }
    
    console.log('\n🎯 Test Complete!');
    
  } catch (error) {
    console.error('💥 Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testCheeseKeywords();