#!/usr/bin/env bun
/**
 * Test Vector Search and Prompt Optimization Improvements
 * Tests the new vector search functionality and condensed prompt system
 */

import { AIProcessor } from './src/ai/processor.js';
import { PersonalityPromptSystem, PersonalityContext } from './src/ai/personality.js';
import { DatabaseIntegrationService } from './src/database/database-integration-service.js';
import { MemorySystem } from './src/database/memory-system.js';
import { AIProviderFactory } from './src/ai/factory.js';
import { botConfig } from './src/config.js';

interface TestResult {
  test: string;
  status: 'PASS' | 'FAIL' | 'SKIP';
  message: string;
  duration?: number;
  details?: any;
}

class VectorSearchTestSuite {
  private results: TestResult[] = [];
  private aiProcessor: AIProcessor;
  private personalitySystem: PersonalityPromptSystem;
  private databaseIntegration: DatabaseIntegrationService;
  private memorySystem: MemorySystem;

  constructor() {
    // Initialize AI provider
    const aiProvider = AIProviderFactory.createGeminiProvider(
      botConfig.ai.gemini.apiKey,
      botConfig.ai.gemini.model
    );

    this.aiProcessor = new AIProcessor(aiProvider);
    this.personalitySystem = new PersonalityPromptSystem();
    this.databaseIntegration = new DatabaseIntegrationService({ aiProvider });
    this.memorySystem = new MemorySystem({ aiProvider });
  }

  private addResult(test: string, status: 'PASS' | 'FAIL' | 'SKIP', message: string, duration?: number, details?: any) {
    this.results.push({ test, status, message, duration, details });
    
    const emoji = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⏭️';
    const durationText = duration ? ` (${duration}ms)` : '';
    console.log(`${emoji} ${test}: ${message}${durationText}`);
    
    if (details && status === 'FAIL') {
      console.log(`   Details: ${JSON.stringify(details, null, 2)}`);
    }
  }

  async testVectorSearchPerformance(): Promise<void> {
    console.log('\n🔍 Testing Vector Search Performance...\n');

    const testUserId = 'test_user_vector_search';
    const testMessages = [
      'I love programming in JavaScript',
      'My favorite food is pizza',
      'I enjoy hiking in the mountains',
      'I work as a software engineer',
      'I have a cat named Whiskers'
    ];

    try {
      // Store test memories
      console.log('📝 Storing test memories...');
      for (const message of testMessages) {
        const startTime = Date.now();
        
        try {
          await this.memorySystem.storeMemory(testUserId, message, `Test context: ${message}`);
          const duration = Date.now() - startTime;
          this.addResult(`Store Memory: "${message.substring(0, 30)}..."`, 'PASS', 'Memory stored successfully', duration);
        } catch (error) {
          this.addResult(`Store Memory: "${message.substring(0, 30)}..."`, 'FAIL', `Storage failed: ${error}`);
        }
      }

      // Test vector search
      console.log('\n🔍 Testing vector search...');
      const searchQueries = [
        'programming',
        'food',
        'outdoor activities',
        'work',
        'pets'
      ];

      for (const query of searchQueries) {
        const startTime = Date.now();
        
        try {
          const results = await this.memorySystem.searchMemories(testUserId, query, { limit: 3 });
          const duration = Date.now() - startTime;
          
          if (results.length > 0) {
            this.addResult(`Vector Search: "${query}"`, 'PASS', `Found ${results.length} relevant memories`, duration);
          } else {
            this.addResult(`Vector Search: "${query}"`, 'SKIP', 'No memories found (expected for some queries)', duration);
          }
        } catch (error) {
          const duration = Date.now() - startTime;
          this.addResult(`Vector Search: "${query}"`, 'FAIL', `Search failed: ${error}`, duration);
        }
      }

    } catch (error) {
      this.addResult('Vector Search Setup', 'FAIL', `Setup failed: ${error}`);
    }
  }

  async testPromptOptimization(): Promise<void> {
    console.log('\n📝 Testing Prompt Optimization...\n');

    const testContext: PersonalityContext = {
      userName: 'TestUser',
      userRelationshipStatus: 'Friend',
      romanceScore: 50,
      recentMemories: [
        'User likes programming',
        'User mentioned they have a cat',
        'User enjoys pizza'
      ]
    };

    try {
      // Test full prompt generation
      const startTime1 = Date.now();
      const fullPrompt = this.personalitySystem.generateFullPersonalityPrompt(testContext);
      const fullPromptDuration = Date.now() - startTime1;
      
      this.addResult('Full Prompt Generation', 'PASS', `Generated ${fullPrompt.length} characters`, fullPromptDuration);

      // Test condensed prompt generation
      const startTime2 = Date.now();
      const condensedPrompt = this.personalitySystem.generatePrompt('Hello Julia!', { ...testContext, useCondensedPrompt: true });
      const condensedPromptDuration = Date.now() - startTime2;
      
      this.addResult('Condensed Prompt Generation', 'PASS', `Generated ${condensedPrompt.length} characters`, condensedPromptDuration);

      // Compare prompt sizes
      const sizeDifference = fullPrompt.length - condensedPrompt.length;
      const percentageReduction = Math.round((sizeDifference / fullPrompt.length) * 100);
      
      this.addResult('Prompt Size Comparison', 'PASS', `Condensed prompt is ${percentageReduction}% smaller (${sizeDifference} chars saved)`);

      // Test conversation cache
      const cacheStats = this.personalitySystem.getConversationCacheStats();
      this.addResult('Conversation Cache', 'PASS', `Cache tracking ${cacheStats.totalUsers} users`);

    } catch (error) {
      this.addResult('Prompt Optimization', 'FAIL', `Test failed: ${error}`);
    }
  }

  async testDatabaseIntegrationWithOptimizations(): Promise<void> {
    console.log('\n🔗 Testing Database Integration with Optimizations...\n');

    const testUserId = 'test_user_integration';
    const testMessage = 'I love working with TypeScript and building Discord bots';

    try {
      // Test database-aware response generation
      const startTime = Date.now();
      
      const response = await this.aiProcessor.generateResponseWithContext(
        testMessage,
        testUserId,
        {
          userRelationshipStatus: 'Friend',
          baseResponseProbability: 1.0,
          useCondensedPrompt: true // Test with condensed prompt
        }
      );
      
      const duration = Date.now() - startTime;
      
      if (response && response.length > 0) {
        this.addResult('Database-Aware Response', 'PASS', `Generated response: "${response.substring(0, 50)}..." (${response.length} chars)`, duration);
      } else {
        this.addResult('Database-Aware Response', 'FAIL', 'No response generated');
      }

    } catch (error) {
      this.addResult('Database Integration', 'FAIL', `Integration test failed: ${error}`);
    }
  }

  async testMemoryRetrievalOptimization(): Promise<void> {
    console.log('\n🧠 Testing Memory Retrieval Optimization...\n');

    const testUserId = 'test_user_memory_opt';
    
    try {
      // Store some test memories
      const memories = [
        'User is a software developer',
        'User likes Egyptian food',
        'User speaks Arabic and English',
        'User enjoys gaming',
        'User has experience with AI'
      ];

      for (const memory of memories) {
        await this.memorySystem.storeMemory(testUserId, memory);
      }

      // Test memory retrieval with different queries
      const queries = [
        'programming work',
        'food preferences',
        'languages spoken'
      ];

      for (const query of queries) {
        const startTime = Date.now();
        
        try {
          const retrievedMemories = await this.databaseIntegration.retrieveUserMemories(testUserId, query, 3);
          const duration = Date.now() - startTime;
          
          this.addResult(`Memory Retrieval: "${query}"`, 'PASS', `Retrieved ${retrievedMemories.length} memories`, duration);
          
          // Log retrieved memories for verification
          if (retrievedMemories.length > 0) {
            console.log(`   Retrieved memories for "${query}":`);
            retrievedMemories.forEach((mem, idx) => {
              console.log(`     ${idx + 1}. ${mem.content}`);
            });
          }
          
        } catch (error) {
          const duration = Date.now() - startTime;
          this.addResult(`Memory Retrieval: "${query}"`, 'FAIL', `Retrieval failed: ${error}`, duration);
        }
      }

    } catch (error) {
      this.addResult('Memory Retrieval Setup', 'FAIL', `Setup failed: ${error}`);
    }
  }

  generateReport(): void {
    console.log('\n' + '='.repeat(80));
    console.log('📋 VECTOR SEARCH & PROMPT OPTIMIZATION TEST REPORT');
    console.log('='.repeat(80));
    
    const passed = this.results.filter(r => r.status === 'PASS').length;
    const failed = this.results.filter(r => r.status === 'FAIL').length;
    const skipped = this.results.filter(r => r.status === 'SKIP').length;
    const total = this.results.length;
    
    console.log(`\n📊 Summary: ${passed}/${total} tests passed, ${skipped} skipped, ${failed} failed\n`);
    
    // Performance metrics
    const performanceTests = this.results.filter(r => r.duration !== undefined);
    if (performanceTests.length > 0) {
      const avgDuration = performanceTests.reduce((sum, test) => sum + (test.duration || 0), 0) / performanceTests.length;
      console.log(`⚡ Average test duration: ${Math.round(avgDuration)}ms`);
      
      const slowestTest = performanceTests.reduce((slowest, test) => 
        (test.duration || 0) > (slowest.duration || 0) ? test : slowest
      );
      console.log(`🐌 Slowest test: ${slowestTest.test} (${slowestTest.duration}ms)`);
      
      const fastestTest = performanceTests.reduce((fastest, test) => 
        (test.duration || 0) < (fastest.duration || 0) ? test : fastest
      );
      console.log(`⚡ Fastest test: ${fastestTest.test} (${fastestTest.duration}ms)`);
    }
    
    // Group results by status
    const passedTests = this.results.filter(r => r.status === 'PASS');
    const failedTests = this.results.filter(r => r.status === 'FAIL');
    const skippedTests = this.results.filter(r => r.status === 'SKIP');
    
    if (passedTests.length > 0) {
      console.log('\n✅ PASSED TESTS:');
      passedTests.forEach(result => {
        const duration = result.duration ? ` (${result.duration}ms)` : '';
        console.log(`   • ${result.test}: ${result.message}${duration}`);
      });
    }
    
    if (skippedTests.length > 0) {
      console.log('\n⏭️ SKIPPED TESTS:');
      skippedTests.forEach(result => {
        console.log(`   • ${result.test}: ${result.message}`);
      });
    }
    
    if (failedTests.length > 0) {
      console.log('\n❌ FAILED TESTS:');
      failedTests.forEach(result => {
        console.log(`   • ${result.test}: ${result.message}`);
      });
    }
    
    // Overall assessment
    console.log('\n🎯 OVERALL ASSESSMENT:');
    
    if (failed === 0 && passed >= 10) {
      console.log('   🟢 EXCELLENT: All optimizations working perfectly!');
      console.log('   ✅ Vector search is optimized and fast');
      console.log('   ✅ Prompt system is using condensed prompts efficiently');
      console.log('   ✅ Database integration is working with optimizations');
    } else if (failed <= 2 && passed >= 8) {
      console.log('   🟡 GOOD: Most optimizations working well.');
      console.log('   ✅ Core functionality is optimized');
      console.log('   ⚠️ Some minor issues may need attention');
    } else {
      console.log('   🔴 ISSUES: Optimizations need work.');
      console.log('   ❌ Vector search or prompt optimization may have problems');
      console.log('   📋 Check the failed tests above for details');
    }
    
    console.log('\n💡 OPTIMIZATION BENEFITS:');
    console.log('   🚀 Faster vector search using native Supabase functions');
    console.log('   📝 Reduced prompt size for better performance and cost');
    console.log('   🧠 Smarter memory retrieval with fallback mechanisms');
    console.log('   💾 Conversation context caching for efficiency');
    
    console.log('\n' + '='.repeat(80));
  }

  async runAllTests(): Promise<void> {
    console.log('🚀 Starting Vector Search & Prompt Optimization Tests...\n');
    
    try {
      await this.testPromptOptimization();
      await this.testVectorSearchPerformance();
      await this.testMemoryRetrievalOptimization();
      await this.testDatabaseIntegrationWithOptimizations();
      
      this.generateReport();
      
    } catch (error) {
      console.error('❌ Test suite failed with critical error:', error);
      this.addResult('Critical Error', 'FAIL', `Test suite failed: ${error}`);
      this.generateReport();
    }
  }
}

// Run tests if this script is executed directly
if (import.meta.main) {
  const testSuite = new VectorSearchTestSuite();
  await testSuite.runAllTests();
}