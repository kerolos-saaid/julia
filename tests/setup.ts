import { config } from 'dotenv';
import { mock } from 'bun:test';

// Load test environment variables
config({ path: '.env.test' });

// Global test setup
console.log('🧪 Test environment initialized');

// Mock Discord.js for testing
export const mockDiscordClient = {
  user: { tag: 'Julia#1234' },
  login: mock().mockResolvedValue(undefined),
  on: mock(),
  once: mock(),
};

// Mock OpenAI for testing
export const mockOpenAI = {
  chat: {
    completions: {
      create: mock(),
    },
  },
  embeddings: {
    create: mock(),
  },
};

// Test utilities
export function createMockMessage(content: string, authorId: string = 'test-user-123') {
  return {
    id: 'test-message-123',
    content,
    author: {
      id: authorId,
      bot: false,
      tag: 'TestUser#1234',
    },
    channel: {
      id: 'test-channel-123',
    },
    guild: {
      id: 'test-guild-123',
    },
    mentions: {
      has: mock().mockReturnValue(false),
    },
    reply: mock().mockResolvedValue(undefined),
    react: mock().mockResolvedValue(undefined),
    createdTimestamp: Date.now(),
  };
}