#!/usr/bin/env bun

/**
 * Test script for improved fact detection system
 */

import { MemoryIngestionPipeline } from './src/database/memory-ingestion.js';
import { MemorySystem } from './src/database/memory-system.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

async function testImprovedFactDetection() {
  console.log('🧪 Testing Improved Fact Detection System\n');

  try {
    // Initialize AI provider
    const apiKeys = botConfig.ai.gemini.apiKey.split(',').map(key => key.trim());
    const aiProvider = AIProviderFactory.createGeminiProvider(apiKeys[0], botConfig.ai.gemini.model);
    
    // Initialize systems
    const pipeline = new MemoryIngestionPipeline(aiProvider);
    const memorySystem = new MemorySystem({ aiProvider });

    // Test messages with varying levels of personal information
    const testMessages = [
      // Should be stored (good personal info)
      {
        content: "انا اسمي أحمد وبشتغل software engineer في شركة في القاهرة الجديدة",
        expected: true,
        category: "Personal Identity"
      },
      {
        content: "I'm 25 years old, single, and I love playing football on weekends",
        expected: true,
        category: "Personal Details"
      },
      {
        content: "عايش في المعادي مع اهلي وبدرس في الجامعة الأمريكية",
        expected: true,
        category: "Living Situation"
      },
      {
        content: "My girlfriend broke up with me last week, feeling really sad about it",
        expected: true,
        category: "Relationship Status"
      },
      {
        content: "بحب أسمع عمرو دياب وتامر حسني، وبروح الساحل الشمالي كل صيف",
        expected: true,
        category: "Interests & Lifestyle"
      },
      
      // Should NOT be stored (generic/low quality)
      {
        content: "hi",
        expected: false,
        category: "Generic Greeting"
      },
      {
        content: "lol 😂",
        expected: false,
        category: "Generic Response"
      },
      {
        content: "okay thanks",
        expected: false,
        category: "Generic Acknowledgment"
      },
      {
        content: "ازيك عامل ايه",
        expected: false,
        category: "Generic Question"
      },
      {
        content: "good morning everyone",
        expected: false,
        category: "Generic Greeting"
      },
      
      // Edge cases
      {
        content: "I use Discord to chat with friends",
        expected: false,
        category: "Obvious/Generic Info"
      },
      {
        content: "I speak Arabic and English",
        expected: false,
        category: "Obvious Language Info"
      },
      {
        content: "I'm working on a new project at work, it's about machine learning and AI",
        expected: true,
        category: "Work Project Details"
      }
    ];

    console.log('📊 Testing Message Storage Decisions:\n');

    let correctPredictions = 0;
    let totalTests = testMessages.length;

    for (let i = 0; i < testMessages.length; i++) {
      const test = testMessages[i];
      console.log(`${i + 1}. Testing: "${test.content}"`);
      console.log(`   Category: ${test.category}`);
      console.log(`   Expected: ${test.expected ? 'STORE' : 'SKIP'}`);

      try {
        // Test shouldStoreMessage
        const shouldStore = await memorySystem.shouldStoreMessage(test.content);
        console.log(`   Result: ${shouldStore ? 'STORE' : 'SKIP'} ${shouldStore === test.expected ? '✅' : '❌'}`);

        if (shouldStore === test.expected) {
          correctPredictions++;
        }

        // If it should be stored, test fact extraction quality
        if (shouldStore) {
          const extraction = await pipeline.extractPersonalInformation(test.content);
          console.log(`   Facts extracted: ${extraction.facts.length}`);
          
          if (extraction.facts.length > 0) {
            extraction.facts.forEach((fact, idx) => {
              console.log(`     ${idx + 1}. "${fact}"`);
            });
          }
          
          if (extraction.emotionalContext) {
            console.log(`   Emotional context: "${extraction.emotionalContext}"`);
          }
        }

      } catch (error) {
        console.error(`   ❌ Error: ${error}`);
      }

      console.log(''); // Empty line for readability
    }

    // Results summary
    const accuracy = (correctPredictions / totalTests) * 100;
    console.log('📈 RESULTS SUMMARY:');
    console.log(`   Correct predictions: ${correctPredictions}/${totalTests}`);
    console.log(`   Accuracy: ${accuracy.toFixed(1)}%`);
    
    if (accuracy >= 80) {
      console.log('   🎉 Great! Fact detection is working well');
    } else if (accuracy >= 60) {
      console.log('   ⚠️  Decent performance, but could be improved');
    } else {
      console.log('   ❌ Poor performance, needs more work');
    }

    // Test some specific Egyptian/Franco patterns
    console.log('\n🇪🇬 Testing Egyptian/Franco Patterns:');
    
    const egyptianTests = [
      "ana 3ayesh fi masr w ba7eb el football",
      "بشتغل في شركة تكنولوجيا في مدينة نصر",
      "7abibi ana m3ak fi kol 7aga",
      "عندي قطة اسمها مشمش وبحبها جدا"
    ];

    for (const test of egyptianTests) {
      console.log(`\nTesting: "${test}"`);
      try {
        const shouldStore = await memorySystem.shouldStoreMessage(test);
        console.log(`Should store: ${shouldStore ? 'YES' : 'NO'}`);
        
        if (shouldStore) {
          const extraction = await pipeline.extractPersonalInformation(test);
          console.log(`Facts: ${extraction.facts.length}`);
          extraction.facts.forEach(fact => console.log(`  - ${fact}`));
        }
      } catch (error) {
        console.error(`Error: ${error}`);
      }
    }

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testImprovedFactDetection().catch(console.error);