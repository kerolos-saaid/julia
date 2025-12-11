import { describe, it, expect, beforeAll } from 'bun:test';

describe('Bot Configuration', () => {
  beforeAll(() => {
    // Set environment variables for testing
    process.env.DISCORD_BOT_TOKEN = 'test-token';
    process.env.DISCORD_CLIENT_ID = 'test-client-id';
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'test-anon-key';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
  });

  it('should load configuration from environment variables', async () => {
    // Import after setting env vars
    const { botConfig } = await import('../src/config.js');
    expect(botConfig.discord.token).toBeDefined();
    expect(botConfig.ai.gemini.apiKey).toBeDefined();
    expect(botConfig.supabase.url).toBeDefined();
  });

  it('should validate required configuration fields', async () => {
    const { validateConfig } = await import('../src/config.js');
    expect(() => validateConfig()).not.toThrow();
  });

  it('should throw error when required fields are missing', async () => {
    // Temporarily clear a required env var
    const originalToken = process.env.DISCORD_BOT_TOKEN;
    process.env.DISCORD_BOT_TOKEN = '';
    
    // Clear module cache and re-import
    delete require.cache[require.resolve('../src/config.js')];
    const { validateConfig } = await import('../src/config.js');
    
    expect(() => validateConfig()).toThrow(/Missing required environment variables/);
    
    // Restore original value
    process.env.DISCORD_BOT_TOKEN = originalToken;
  });

  it('should parse probability values correctly', async () => {
    const { botConfig } = await import('../src/config.js');
    expect(botConfig.bot.responseProbabilityKeyword).toBe(0.3);
    expect(botConfig.bot.responseProbabilityBaseline).toBe(0.01);
  });
});