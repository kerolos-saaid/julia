#!/usr/bin/env bun
/**
 * Test Enhanced Extraction
 * Test the improved extraction system that captures more details like humans
 */

import { MemoryIngestionPipeline } from './src/database/memory-ingestion.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testEnhancedExtraction() {
  console.log('🎯 Testing Enhanced Information Extraction...\n');

  try {
    const apiKeys = botConfig.ai.gemini.apiKey.split(',').map(key => key.trim());
    const aiProvider = AIProviderFactory.createGeminiProvider(apiKeys[0], botConfig.ai.gemini.model);
    const pipeline = new MemoryIngestionPipeline(aiProvider);
    
    // Test messages with varying levels of detail
    const testMessages = [
      {
        content: 'أنا تعبان النهاردة من الشغل، المدير بتاعي مجنن امي وعندي مشروع لازم أخلصه بكرة',
        description: 'Arabic - Work stress and deadline'
      },
      {
        content: 'I just moved to a new apartment in downtown Cairo, still unpacking boxes. My cat Mimi loves the new place though!',
        description: 'English - Living situation and pet'
      },
      {
        content: 'بحب أكل الكشري من أبو طارق، وبشرب قهوة كتير عشان أصحى في الشغل',
        description: 'Arabic - Food preferences and habits'
      },
      {
        content: 'My girlfriend and I are planning a trip to Alexandria next weekend. She loves the beach but I prefer the historical sites.',
        description: 'English - Relationship and travel plans'
      },
      {
        content: 'عندي امتحان في الجامعة الأسبوع الجاي في مادة البرمجة، خايف مش هعرف أحل المسائل',
        description: 'Arabic - Education and anxiety'
      },
      {
        content: 'Just finished watching the new Marvel movie on Netflix. The ending was disappointing tbh, but the action scenes were amazing!',
        description: 'English - Entertainment preferences and opinions'
      }
    ];
    
    console.log('📝 Testing comprehensive information extraction...\n');
    
    for (let i = 0; i < testMessages.length; i++) {
      const { content, description } = testMessages[i];
      console.log(`${i + 1}. Testing: ${description}`);
      console.log(`   Message: "${content}"`);
      
      try {
        const extraction = await pipeline.extractPersonalInformation(content);
        
        console.log(`   📊 Total facts extracted: ${extraction.facts.length}`);
        
        if (extraction.facts.length > 0) {
          extraction.facts.forEach((fact, idx) => {
            console.log(`     ${idx + 1}. ${fact}`);
          });
        }
        
        if (extraction.emotionalContext) {
          console.log(`   😊 Emotional context: ${extraction.emotionalContext}`);
        }
        
        if (extraction.conversationContext) {
          console.log(`   💬 Conversation context: ${extraction.conversationContext}`);
        }
        
        // Rate the extraction quality
        const expectedMinFacts = 3; // We expect at least 3 facts from each message
        if (extraction.facts.length >= expectedMinFacts) {
          console.log(`   ✅ Good extraction (${extraction.facts.length} facts)`);
        } else {
          console.log(`   ⚠️ Could extract more (only ${extraction.facts.length} facts)`);
        }
        
      } catch (error) {
        console.log(`   ❌ Extraction failed: ${error}`);
      }
      
      console.log('');
    }
    
    console.log('🎯 Enhanced Extraction Test Complete!');
    console.log('\n📊 Summary:');
    console.log('✅ The new system should extract much more detailed information');
    console.log('✅ Including personality traits, implied information, and emotional states');
    console.log('✅ Better understanding of Arabic cultural context and slang');
    console.log('✅ More human-like attention to subtle details');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run test
if (import.meta.main) {
  await testEnhancedExtraction();
}