/**
 * Example usage of the database system
 * Demonstrates how to use the UserProfileManager, MemoryManager, and ChannelStateManager
 */

import { 
  UserProfileManager, 
  MemoryManager, 
  ChannelStateManager, 
  DatabaseSetup,
  verifyDatabaseConnection 
} from './index.js';

/**
 * Example function showing basic database operations
 */
export async function exampleDatabaseUsage() {
  console.log('🚀 Starting database example...');

  try {
    // 1. Verify database connection
    const connectionResult = await verifyDatabaseConnection();
    if (!connectionResult.success) {
      console.error('❌ Database connection failed:', connectionResult.error);
      return;
    }
    console.log('✅ Database connection verified');

    // 2. Initialize managers
    const profileManager = new UserProfileManager();
    const memoryManager = new MemoryManager();
    const channelManager = new ChannelStateManager();

    // 3. Example user ID (Discord snowflake format)
    const exampleUserId = '123456789012345678';
    const exampleChannelId = '987654321098765432';

    // 4. Create or get user profile
    console.log('\n👤 Working with user profiles...');
    const profileResult = await profileManager.getProfile(exampleUserId);
    if (profileResult.success) {
      console.log('📋 User profile:', {
        userId: profileResult.data!.userId,
        relationshipStatus: profileResult.data!.relationshipStatus,
        romanceScore: profileResult.data!.romanceScore,
        interactionCount: profileResult.data!.interactionCount,
      });
    }

    // 5. Update user profile
    const updateResult = await profileManager.updateProfile(exampleUserId, {
      romanceScore: 25,
      vibeCheck: 'positive',
      interactionCount: 5,
    });
    if (updateResult.success) {
      console.log('✅ Profile updated successfully');
    }

    // 6. Store a memory (example without actual embedding)
    console.log('\n🧠 Working with memories...');
    const memoryResult = await memoryManager.storeMemory(
      exampleUserId,
      'User mentioned they love Egyptian food, especially koshary',
      ['egyptian', 'food', 'koshary', 'love'],
      new Array(1536).fill(0.1), // Placeholder embedding
      {
        originalLanguage: 'english',
        extractedFacts: ['loves Egyptian food', 'favorite dish is koshary'],
        emotionalContext: 'positive',
      }
    );
    if (memoryResult.success) {
      console.log('✅ Memory stored successfully');
    }

    // 7. Search memories
    const searchResult = await memoryManager.searchMemoriesByKeywords(
      exampleUserId,
      ['food', 'egyptian']
    );
    if (searchResult.success) {
      console.log(`🔍 Found ${searchResult.data!.length} related memories`);
    }

    // 8. Update channel activity
    console.log('\n📺 Working with channel states...');
    const channelResult = await channelManager.updateChannelActivity(
      exampleChannelId,
      exampleUserId,
      'Hello everyone! How is everyone doing today?',
      false
    );
    if (channelResult.success) {
      console.log('✅ Channel activity updated');
    }

    // 9. Get channel statistics
    const channelStats = await channelManager.getChannelStats();
    if (channelStats.success) {
      console.log('📊 Channel statistics:', channelStats.data);
    }

    // 10. Get profile statistics
    const profileStats = await profileManager.getProfileStats();
    if (profileStats.success) {
      console.log('📊 Profile statistics:', profileStats.data);
    }

    console.log('\n🎉 Database example completed successfully!');

  } catch (error) {
    console.error('❌ Database example failed:', error);
  }
}

/**
 * Example function for relationship tracking workflow
 */
export async function exampleRelationshipTracking(userId: string) {
  const profileManager = new UserProfileManager();

  console.log(`💕 Tracking relationship progression for user ${userId}...`);

  try {
    // Get current profile
    const profile = await profileManager.getProfile(userId);
    if (!profile.success) {
      console.error('Failed to get profile:', profile.error);
      return;
    }

    console.log(`Current relationship status: ${profile.data!.relationshipStatus}`);
    console.log(`Current romance score: ${profile.data!.romanceScore}`);

    // Simulate interaction analysis that increases romance score
    const analysisResult = await profileManager.analyzeAndUpdateProfile(userId, {
      romanceIndicator: 10, // Positive interaction
      vibeCheck: 'flirty',
      suggestedAction: 'Flirt',
      memoryFacts: ['User complimented Julia', 'Late night conversation'],
    });

    if (analysisResult.success) {
      console.log(`Updated relationship status: ${analysisResult.data!.relationshipStatus}`);
      console.log(`Updated romance score: ${analysisResult.data!.romanceScore}`);
    }

    // Check if user qualifies for high romance features
    const highRomanceProfiles = await profileManager.getHighRomanceProfiles(75);
    if (highRomanceProfiles.success) {
      const isHighRomance = highRomanceProfiles.data!.some(p => p.userId === userId);
      console.log(`User qualifies for DM slides: ${isHighRomance}`);
    }

  } catch (error) {
    console.error('Relationship tracking failed:', error);
  }
}

/**
 * Example function for memory-based personalization
 */
export async function exampleMemoryPersonalization(userId: string, currentMessage: string) {
  const memoryManager = new MemoryManager();

  console.log(`🎯 Personalizing response for user ${userId}...`);

  try {
    // Extract keywords from current message for memory search
    const keywords = currentMessage
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 5);

    // Search for relevant memories
    const relevantMemories = await memoryManager.searchMemoriesByKeywords(userId, keywords, 3);
    
    if (relevantMemories.success && relevantMemories.data!.length > 0) {
      console.log(`Found ${relevantMemories.data!.length} relevant memories:`);
      
      for (const memory of relevantMemories.data!) {
        console.log(`- ${memory.content.substring(0, 100)}...`);
      }

      // In a real implementation, these memories would be injected into the AI prompt
      console.log('💡 These memories can be used to personalize the response');
    } else {
      console.log('No relevant memories found for this context');
    }

    // Get memory statistics
    const memoryStats = await memoryManager.getMemoryStats(userId);
    if (memoryStats.success) {
      console.log('📊 Memory statistics:', memoryStats.data);
    }

  } catch (error) {
    console.error('Memory personalization failed:', error);
  }
}

// Export for use in other parts of the application
export {
  UserProfileManager,
  MemoryManager,
  ChannelStateManager,
  DatabaseSetup,
};