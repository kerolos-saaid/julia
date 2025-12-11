/**
 * Memory System Usage Examples
 * Demonstrates how to use the complete memory system
 */

import { MemorySystem } from '../database/memory-system.js';
import { GeminiProvider } from '../ai/providers/gemini.js';

async function demonstrateMemorySystem() {
  // Initialize AI provider
  const aiProvider = new GeminiProvider({
    apiKey: process.env.GEMINI_API_KEY || 'your-api-key',
    model: 'gemini-1.5-flash',
  });

  // Initialize memory system
  const memorySystem = new MemorySystem({ aiProvider });

  const userId = 'user123';

  // Example 1: Store memories from messages
  console.log('=== Storing Memories ===');
  
  const messages = [
    "My name is Ahmed and I'm 25 years old, living in Cairo",
    "I work as a software engineer at a tech startup",
    "ana b7eb el koshary w el molokhia kteer", // Franco: I love koshary and molokhia a lot
    "I'm planning to travel to Alexandria next weekend",
    "My girlfriend Sarah loves photography"
  ];

  for (const message of messages) {
    const result = await memorySystem.storeMemory(userId, message);
    console.log(`Stored: ${result.success ? 'Success' : 'Failed'}`);
    if (result.extractedFacts.length > 0) {
      console.log(`  Facts: ${result.extractedFacts.join(', ')}`);
    }
  }

  // Example 2: Search memories with enhanced hybrid search
  console.log('\n=== Searching Memories ===');
  
  const searchQueries = [
    "What's his name and age?",
    "Where does he work?",
    "food preferences",
    "travel plans"
  ];

  for (const query of searchQueries) {
    const results = await memorySystem.searchMemories(userId, query, { 
      limit: 3,
      boostRecentMemories: true,
      includeKeywordSearch: true,
      includeSemanticSearch: true,
    });
    console.log(`\nQuery: "${query}"`);
    
    for (const result of results) {
      console.log(`  - Score: ${result.relevanceScore.toFixed(3)} | Type: ${result.matchType}`);
      console.log(`    Facts: ${result.memory.metadata.extractedFacts?.join(', ') || 'None'}`);
      console.log(`    Language: ${result.memory.metadata.originalLanguage || 'unknown'}`);
      console.log(`    Age: ${Math.floor((Date.now() - result.memory.createdAt.getTime()) / (1000 * 60 * 60 * 24))} days`);
    }
  }

  // Example 3: Get memories for prompt injection with enhanced context
  console.log('\n=== Memory Injection ===');
  
  const basePrompt = "Respond to the user in Julia's personality style";
  const userQuery = "Tell me about my food preferences";
  
  const injectionContext = await memorySystem.getMemoriesForPrompt(
    userId, 
    userQuery, 
    basePrompt,
    { 
      limit: 3, 
      boostRecentMemories: true,
      threshold: 0.6,
      includeKeywordSearch: true,
      includeSemanticSearch: true,
    }
  );

  console.log(`Found ${injectionContext.totalMemories} relevant memories`);
  console.log('Enhanced prompt with memory context:');
  console.log('=' .repeat(50));
  console.log(injectionContext.injectionPrompt);
  console.log('=' .repeat(50));

  // Example 4: Get memory statistics
  console.log('\n=== Memory Statistics ===');
  
  const stats = await memorySystem.getMemoryStatistics(userId);
  if (stats) {
    console.log(`Total memories: ${stats.totalMemories}`);
    console.log(`Average facts per memory: ${stats.averageFactsPerMemory.toFixed(1)}`);
    console.log('Language breakdown:', stats.languageBreakdown);
    if (stats.oldestMemory && stats.newestMemory) {
      console.log(`Memory span: ${stats.oldestMemory.toDateString()} to ${stats.newestMemory.toDateString()}`);
    }
  }

  // Example 5: Process multilingual text
  console.log('\n=== Multilingual Processing ===');
  
  const multilingualTexts = [
    "I love programming in TypeScript",
    "أحب البرمجة كثيراً", // Arabic: I love programming a lot
    "ana ba7eb el programming w el AI", // Franco: I love programming and AI
  ];

  for (const text of multilingualTexts) {
    const processed = await memorySystem.processText(text);
    console.log(`\nText: "${text}"`);
    console.log(`Language: ${processed.language}`);
    console.log(`Keywords: ${processed.keywords.join(', ')}`);
    if (processed.translatedKeywords) {
      console.log(`Translated: ${processed.translatedKeywords.join(', ')}`);
    }
  }
}

// Run the demonstration
if (process.argv[1] === import.meta.url) {
  demonstrateMemorySystem().catch(console.error);
}

export { demonstrateMemorySystem };