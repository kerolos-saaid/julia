/**
 * Test Data Generators
 * Utilities for generating realistic test data for Discord messages, users, and scenarios
 */

import type { Client, Message } from 'discord.js';
import { mock } from 'bun:test';
import type { DiscordMessage, DiscordAttachment } from '../../src/discord/interfaces.js';
import type { UserProfile } from '../../src/database/interfaces.js';
import type { AIProvider } from '../../src/ai/interfaces.js';

// Egyptian/Franco phrases for realistic content generation
const EGYPTIAN_PHRASES = [
  'ya 3am',
  'mesh keda',
  '7abiby',
  'ya ged3an',
  'wallahi',
  'ma3lesh',
  'khalas',
  'yalla',
  'enta eh',
  'ana msh fahm',
  'da eh da',
  'mesh momken',
  'tab3an',
  'akeed',
  'bas keda',
  'ya salam'
];

const ENGLISH_PHRASES = [
  'what\'s up',
  'how are you',
  'that\'s crazy',
  'no way',
  'for real',
  'i can\'t even',
  'that\'s so funny',
  'omg',
  'lol',
  'bruh',
  'facts',
  'periodt',
  'slay queen',
  'mood',
  'vibe check'
];

const TOPICS = [
  'movies', 'music', 'games', 'food', 'travel', 'work', 'school', 'friends',
  'family', 'relationships', 'weather', 'news', 'sports', 'technology',
  'fashion', 'art', 'books', 'tv shows', 'memes', 'drama'
];

const EMOTIONS = [
  'happy', 'sad', 'excited', 'angry', 'confused', 'tired', 'stressed',
  'relaxed', 'bored', 'anxious', 'grateful', 'frustrated', 'proud',
  'embarrassed', 'surprised', 'disappointed'
];

/**
 * Create a mock Discord client for testing
 */
export function createMockClient(): Client {
  return {
    user: { 
      id: 'julia-bot-123', 
      tag: 'Julia#1234',
      username: 'Julia'
    },
    channels: {
      fetch: mock().mockResolvedValue({
        id: 'channel-123',
        isTextBased: () => true,
        send: mock().mockResolvedValue({
          id: 'sent-message-123',
          content: 'mock response'
        }),
        sendTyping: mock().mockResolvedValue(undefined),
        messages: {
          fetch: mock().mockResolvedValue({
            id: 'fetched-message-123',
            react: mock().mockResolvedValue(undefined)
          })
        }
      })
    },
    users: {
      fetch: mock().mockResolvedValue({
        id: 'user-123',
        username: 'TestUser',
        createDM: mock().mockResolvedValue({
          id: 'dm-channel-123',
          send: mock().mockResolvedValue(undefined)
        }),
        send: mock().mockResolvedValue(undefined)
      })
    },
    guilds: {
      cache: new Map([
        ['guild-123', {
          id: 'guild-123',
          name: 'Test Server',
          memberCount: 100
        }]
      ])
    },
    on: mock(),
    once: mock(),
    login: mock().mockResolvedValue('mock-token')
  } as unknown as Client;
}

/**
 * Create a mock AI provider for testing
 */
export function createMockAIProvider(): AIProvider {
  return {
    generateText: mock().mockImplementation(async (prompt: string) => {
      // Generate contextual responses based on prompt content
      if (prompt.includes('roast') || prompt.includes('toxic')) {
        return 'lol imagine being this pressed 💀';
      }
      if (prompt.includes('flirt') || prompt.includes('romance')) {
        return 'aww thanks 7abiby 💕';
      }
      if (prompt.includes('movie') || prompt.includes('film')) {
        return 'eh da mesh 7elw awy';
      }
      if (prompt.includes('sleep') || prompt.includes('tired')) {
        return 'ana ta3bana... 😴';
      }
      
      // Default responses
      const responses = [
        'lol',
        'bruh 💀',
        'facts',
        'mesh keda ya 3am',
        'wallahi?',
        'ya salam',
        'mood tbh',
        'periodt 💅'
      ];
      
      return responses[Math.floor(Math.random() * responses.length)];
    }),

    generateTextWithImage: mock().mockImplementation(async (prompt: string, imageUrl: string) => {
      const imageResponses = [
        'nice pic! 📸',
        'looking good! ✨',
        'da eh da? 😂',
        'slay queen 💅',
        'cute! 🥰',
        'bruh what is this 💀'
      ];
      
      return imageResponses[Math.floor(Math.random() * imageResponses.length)];
    }),

    generateEmbedding: mock().mockImplementation(async (text: string) => {
      // Generate deterministic embedding based on text content
      const embedding = new Array(384).fill(0);
      const textHash = text.split('').reduce((hash, char) => hash + char.charCodeAt(0), 0);
      
      for (let i = 0; i < embedding.length; i++) {
        embedding[i] = Math.sin(textHash + i) * 0.1;
      }
      
      return embedding;
    })
  };
}

/**
 * Create a mock Discord.js Message object for testing
 */
export function createMockDiscordMessage(overrides: any = {}): any {
  const messageId = `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const authorId = `user-${Math.random().toString(36).substr(2, 9)}`;
  const channelId = `channel-${Math.random().toString(36).substr(2, 9)}`;
  
  return {
    id: messageId,
    content: generateRealisticMessageContent(),
    author: {
      id: authorId,
      username: generateRealisticUsername(),
      displayName: generateRealisticDisplayName(),
      bot: false
    },
    channel: {
      id: channelId,
      type: 0 // Text channel
    },
    guild: {
      id: `guild-${Math.random().toString(36).substr(2, 9)}`
    },
    createdTimestamp: Date.now(),
    mentions: {
      has: mock().mockReturnValue(false)
    },
    attachments: new Map(),
    reference: null,
    ...overrides
  };
}

/**
 * Create a test Discord message with realistic content
 */
export function createTestDiscordMessage(overrides: Partial<DiscordMessage> = {}): DiscordMessage {
  const defaultMessage: DiscordMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    content: generateRealisticMessageContent(),
    authorId: `user-${Math.random().toString(36).substr(2, 9)}`,
    channelId: `channel-${Math.random().toString(36).substr(2, 9)}`,
    guildId: `guild-${Math.random().toString(36).substr(2, 9)}`,
    timestamp: new Date(),
    isMention: false,
    isDirectMessage: false,
    attachments: [],
    author: {
      id: `user-${Math.random().toString(36).substr(2, 9)}`,
      username: generateRealisticUsername(),
      displayName: generateRealisticDisplayName(),
      bot: false
    }
  };

  return { ...defaultMessage, ...overrides };
}

/**
 * Generate realistic message content
 */
export function generateRealisticMessageContent(options: {
  includeKeywords?: boolean;
  language?: 'english' | 'franco' | 'mixed';
  emotion?: string;
  topic?: string;
} = {}): string {
  const { includeKeywords = false, language = 'mixed', emotion, topic } = options;
  
  let content = '';
  
  // Choose phrase pool based on language
  let phrases: string[];
  if (language === 'english') {
    phrases = ENGLISH_PHRASES;
  } else if (language === 'franco') {
    phrases = EGYPTIAN_PHRASES;
  } else {
    phrases = [...ENGLISH_PHRASES, ...EGYPTIAN_PHRASES];
  }
  
  // Add topic-based content
  if (topic) {
    const topicPhrases = {
      movies: ['watched a great movie', 'cinema was packed', 'the plot was amazing'],
      music: ['this song is fire', 'concert was lit', 'new album dropped'],
      games: ['just finished this game', 'multiplayer is broken', 'graphics are insane'],
      food: ['tried this restaurant', 'cooking dinner', 'craving pizza'],
      relationships: ['talking to someone new', 'relationship drama', 'single life'],
      work: ['work is stressing me', 'boss is annoying', 'deadline tomorrow']
    };
    
    const topicPhrase = topicPhrases[topic as keyof typeof topicPhrases];
    if (topicPhrase) {
      content += topicPhrase[Math.floor(Math.random() * topicPhrase.length)] + ' ';
    }
  }
  
  // Add emotional context
  if (emotion) {
    const emotionPhrases = {
      happy: ['so happy rn', 'feeling great', 'best day ever'],
      sad: ['feeling down', 'not my day', 'kinda sad'],
      excited: ['so excited!', 'can\'t wait', 'this is amazing'],
      angry: ['so annoyed', 'this is frustrating', 'i\'m done'],
      tired: ['so tired', 'need sleep', 'exhausted']
    };
    
    const emotionPhrase = emotionPhrases[emotion as keyof typeof emotionPhrases];
    if (emotionPhrase) {
      content += emotionPhrase[Math.floor(Math.random() * emotionPhrase.length)] + ' ';
    }
  }
  
  // Add random phrases
  const numPhrases = Math.floor(Math.random() * 3) + 1;
  for (let i = 0; i < numPhrases; i++) {
    content += phrases[Math.floor(Math.random() * phrases.length)] + ' ';
  }
  
  // Add keywords if requested
  if (includeKeywords) {
    const keywords = ['movie', 'love', 'game', 'music', 'toxic'];
    content += keywords[Math.floor(Math.random() * keywords.length)] + ' ';
  }
  
  // Add emojis occasionally
  if (Math.random() < 0.3) {
    const emojis = ['😂', '💀', '🔥', '💕', '😭', '✨', '💅', '🥰', '😎', '🤔'];
    content += emojis[Math.floor(Math.random() * emojis.length)];
  }
  
  return content.trim() || 'hey';
}

/**
 * Generate realistic username
 */
export function generateRealisticUsername(): string {
  const prefixes = ['Ahmed', 'Sara', 'Omar', 'Nour', 'Youssef', 'Menna', 'Karim', 'Dina'];
  const suffixes = ['123', '456', '_official', '_real', 'xo', '2024', '_'];
  
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const suffix = Math.random() < 0.5 ? suffixes[Math.floor(Math.random() * suffixes.length)] : '';
  
  return prefix + suffix;
}

/**
 * Generate realistic display name
 */
export function generateRealisticDisplayName(): string {
  const names = [
    'Ahmed El-Masry', 'Sara Mohamed', 'Omar Hassan', 'Nour Ali',
    'Youssef Ibrahim', 'Menna Khaled', 'Karim Farouk', 'Dina Mahmoud',
    'Amr Tarek', 'Yasmin Adel', 'Mostafa Gamal', 'Rana Sherif'
  ];
  
  return names[Math.floor(Math.random() * names.length)];
}

/**
 * Create a test user profile
 */
export function createTestUserProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  const relationshipStatuses = ['Stranger', 'Friend', 'Bestie', 'Crush', 'Boyfriend'] as const;
  const vibeChecks = ['positive', 'neutral', 'negative', 'flirty', 'sarcastic', 'romantic'];
  
  const defaultProfile: UserProfile = {
    userId: `user-${Math.random().toString(36).substr(2, 9)}`,
    closenessLevel: Math.floor(Math.random() * 10) + 1,
    romanceScore: Math.floor(Math.random() * 100),
    relationshipStatus: relationshipStatuses[Math.floor(Math.random() * relationshipStatuses.length)],
    vibeCheck: vibeChecks[Math.floor(Math.random() * vibeChecks.length)],
    sarcasticTolerance: Math.random(),
    interactionCount: Math.floor(Math.random() * 100),
    lastInteraction: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000) // Within last week
  };
  
  return { ...defaultProfile, ...overrides };
}

/**
 * Generate bulk messages for performance testing
 */
export function generateBulkMessages(count: number, options: {
  userCount?: number;
  channelCount?: number;
  mentionRate?: number;
  keywordRate?: number;
} = {}): Partial<DiscordMessage>[] {
  const { 
    userCount = 10, 
    channelCount = 5, 
    mentionRate = 0.1, 
    keywordRate = 0.2 
  } = options;
  
  const messages: Partial<DiscordMessage>[] = [];
  
  for (let i = 0; i < count; i++) {
    const userId = `bulk-user-${i % userCount}`;
    const channelId = `bulk-channel-${i % channelCount}`;
    const isMention = Math.random() < mentionRate;
    const hasKeywords = Math.random() < keywordRate;
    
    messages.push({
      id: `bulk-msg-${i}`,
      content: generateRealisticMessageContent({ 
        includeKeywords: hasKeywords,
        topic: TOPICS[Math.floor(Math.random() * TOPICS.length)]
      }),
      authorId: userId,
      channelId: channelId,
      isMention,
      timestamp: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000), // Within last day
      author: {
        id: userId,
        username: `BulkUser${i % userCount}`,
        displayName: `Bulk User ${i % userCount}`,
        bot: false
      }
    });
  }
  
  return messages;
}

/**
 * Create performance test users with varied profiles
 */
export function createPerformanceTestUsers(count: number): Array<{
  id: string;
  username: string;
  profile: UserProfile;
}> {
  const users = [];
  
  for (let i = 0; i < count; i++) {
    const userId = `perf-user-${i}`;
    const username = `PerfUser${i}`;
    
    // Create varied relationship distributions
    let relationshipStatus: UserProfile['relationshipStatus'];
    let romanceScore: number;
    let closenessLevel: number;
    
    if (i < count * 0.6) { // 60% strangers
      relationshipStatus = 'Stranger';
      romanceScore = Math.floor(Math.random() * 20);
      closenessLevel = Math.floor(Math.random() * 3) + 1;
    } else if (i < count * 0.85) { // 25% friends
      relationshipStatus = 'Friend';
      romanceScore = Math.floor(Math.random() * 40) + 20;
      closenessLevel = Math.floor(Math.random() * 4) + 4;
    } else if (i < count * 0.95) { // 10% crushes
      relationshipStatus = 'Crush';
      romanceScore = Math.floor(Math.random() * 30) + 70;
      closenessLevel = Math.floor(Math.random() * 3) + 7;
    } else { // 5% boyfriends
      relationshipStatus = 'Boyfriend';
      romanceScore = Math.floor(Math.random() * 10) + 90;
      closenessLevel = 10;
    }
    
    const profile = createTestUserProfile({
      userId,
      relationshipStatus,
      romanceScore,
      closenessLevel,
      interactionCount: Math.floor(Math.random() * 200),
      sarcasticTolerance: Math.random()
    });
    
    users.push({ id: userId, username, profile });
  }
  
  return users;
}

/**
 * Generate realistic conversation between multiple users
 */
export function generateRealisticConversation(
  userIds: string[], 
  topic: string,
  messageCount: number = 10
): Array<{ authorId: string; content: string; timestamp: Date }> {
  const conversation = [];
  const startTime = Date.now();
  
  for (let i = 0; i < messageCount; i++) {
    const authorId = userIds[i % userIds.length];
    const timestamp = new Date(startTime + i * 30000); // 30 seconds apart
    
    let content = '';
    
    // First message introduces topic
    if (i === 0) {
      content = `hey everyone, ${topic}`;
    } else {
      // Generate contextual responses
      const responses = [
        'yeah totally agree',
        'that sounds fun!',
        'count me in',
        'not sure about that',
        'maybe next time',
        'lol that\'s crazy',
        'for real?',
        'wallahi?',
        'mesh keda',
        'ya salam'
      ];
      
      content = responses[Math.floor(Math.random() * responses.length)];
      
      // Occasionally mention Julia
      if (Math.random() < 0.3) {
        content = `@Julia ${content}`;
      }
    }
    
    conversation.push({ authorId, content, timestamp });
  }
  
  return conversation;
}

/**
 * Create test attachment data
 */
export function createTestAttachment(overrides: Partial<DiscordAttachment> = {}): DiscordAttachment {
  const imageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  const defaultAttachment: DiscordAttachment = {
    id: `attachment-${Math.random().toString(36).substr(2, 9)}`,
    url: `https://example.com/image-${Math.random().toString(36).substr(2, 9)}.jpg`,
    filename: `image-${Math.random().toString(36).substr(2, 9)}.jpg`,
    contentType: imageTypes[Math.floor(Math.random() * imageTypes.length)],
    size: Math.floor(Math.random() * 5000000) + 100000, // 100KB to 5MB
    width: Math.floor(Math.random() * 1920) + 480,
    height: Math.floor(Math.random() * 1080) + 320
  };
  
  return { ...defaultAttachment, ...overrides };
}

/**
 * Generate test scenario data for specific use cases
 */
export function generateTestScenario(scenarioType: 
  'romance_progression' | 
  'group_chat' | 
  'toxic_interaction' | 
  'memory_building' |
  'dm_slide' |
  'boredom_revival'
): any {
  
  switch (scenarioType) {
    case 'romance_progression':
      return {
        user: createTestUserProfile({
          relationshipStatus: 'Friend',
          romanceScore: 60,
          closenessLevel: 6
        }),
        messages: [
          'hey julia, how was your day?',
          'you always make me laugh 😊',
          'i love talking to you',
          'you\'re so amazing',
          'thinking about you 💕'
        ]
      };
      
    case 'group_chat':
      return {
        users: [
          { id: 'user1', name: 'Ahmed' },
          { id: 'user2', name: 'Sara' },
          { id: 'user3', name: 'Omar' }
        ],
        conversation: generateRealisticConversation(
          ['user1', 'user2', 'user3'], 
          'planning weekend trip'
        )
      };
      
    case 'toxic_interaction':
      return {
        user: createTestUserProfile({
          relationshipStatus: 'Stranger',
          romanceScore: -5,
          closenessLevel: 1,
          vibeCheck: 'negative'
        }),
        messages: [
          '@Julia you\'re so annoying',
          'nobody likes you',
          'shut up bot'
        ]
      };
      
    case 'memory_building':
      return {
        user: createTestUserProfile({
          relationshipStatus: 'Friend',
          interactionCount: 25
        }),
        personalInfo: [
          'my name is Ahmed and I work as a software engineer',
          'i live in Cairo near the pyramids',
          'my favorite food is koshary',
          'i have a cat named Mimi'
        ]
      };
      
    case 'dm_slide':
      return {
        user: createTestUserProfile({
          relationshipStatus: 'Crush',
          romanceScore: 92,
          closenessLevel: 9
        }),
        time: new Date().setHours(23, 30), // Late night
        trigger: '@Julia good night beautiful 💕'
      };
      
    case 'boredom_revival':
      return {
        channelId: 'inactive-channel',
        lastActivity: new Date(Date.now() - 13 * 60 * 60 * 1000), // 13 hours ago
        crushUser: createTestUserProfile({
          relationshipStatus: 'Crush',
          romanceScore: 85
        })
      };
      
    default:
      return {};
  }
}