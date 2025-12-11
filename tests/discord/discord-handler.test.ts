import { describe, it, expect, mock, beforeEach } from 'bun:test';
import { DiscordHandler, MessageRouter, DefaultDiscordErrorHandler } from '../../src/discord/index.js';
import type { Client, Message, TextChannel, User, Guild } from 'discord.js';

// Mock Discord.js client
const createMockClient = () => ({
  user: { id: 'bot-123', tag: 'Julia#1234' },
  channels: {
    fetch: mock().mockResolvedValue({
      id: 'channel-123',
      isTextBased: () => true,
      send: mock().mockResolvedValue(undefined),
      sendTyping: mock().mockResolvedValue(undefined)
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
  on: mock(),
  once: mock()
} as unknown as Client);

// Mock Discord message
const createMockMessage = (overrides: any = {}) => ({
  id: 'message-123',
  content: 'Hello Julia!',
  author: {
    id: 'user-123',
    username: 'TestUser',
    displayName: 'Test User',
    bot: false,
    tag: 'TestUser#1234'
  },
  channel: {
    id: 'channel-123',
    type: 0 // Guild text channel
  },
  guild: {
    id: 'guild-123'
  },
  mentions: {
    has: mock().mockReturnValue(false)
  },
  attachments: new Map(),
  createdTimestamp: Date.now(),
  reply: mock().mockResolvedValue(undefined),
  react: mock().mockResolvedValue(undefined),
  ...overrides
} as unknown as Message);

describe('Discord Handler', () => {
  let mockClient: Client;
  let discordHandler: DiscordHandler;

  beforeEach(() => {
    mockClient = createMockClient();
    discordHandler = new DiscordHandler(mockClient);
  });

  describe('DiscordHandler', () => {
    it('should initialize with client and message router', () => {
      expect(discordHandler).toBeDefined();
      expect(discordHandler.getClient()).toBe(mockClient);
      expect(discordHandler.getMessageRouter()).toBeInstanceOf(MessageRouter);
    });

    it('should process messages and skip bot messages', async () => {
      const botMessage = createMockMessage({
        author: { bot: true, id: 'bot-456', username: 'OtherBot' }
      });

      // Should not throw error and should skip processing
      await expect(discordHandler.onMessage(botMessage)).resolves.toBeUndefined();
    });

    it('should convert Discord message to DiscordMessage interface', async () => {
      const message = createMockMessage({
        mentions: { has: mock().mockReturnValue(true) } // Bot is mentioned
      });

      // Mock the message router to capture the converted message
      const routeMessageSpy = mock();
      discordHandler.getMessageRouter().routeMessage = routeMessageSpy;

      await discordHandler.onMessage(message);

      expect(routeMessageSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'message-123',
          content: 'Hello Julia!',
          authorId: 'user-123',
          channelId: 'channel-123',
          guildId: 'guild-123',
          isMention: true,
          isDirectMessage: false,
          attachments: [],
          author: expect.objectContaining({
            id: 'user-123',
            username: 'TestUser',
            bot: false
          })
        })
      );
    });

    it('should handle direct messages correctly', async () => {
      const dmMessage = createMockMessage({
        channel: { id: 'dm-channel-123', type: 1 }, // DM channel type
        guild: null
      });

      const routeMessageSpy = mock();
      discordHandler.getMessageRouter().routeMessage = routeMessageSpy;

      await discordHandler.onMessage(dmMessage);

      expect(routeMessageSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          isDirectMessage: true,
          guildId: undefined
        })
      );
    });
  });

  describe('Message Sending', () => {
    it('should send message to channel with typing simulation', async () => {
      const channelMock = {
        id: 'channel-123',
        isTextBased: () => true,
        send: mock().mockResolvedValue(undefined),
        sendTyping: mock().mockResolvedValue(undefined)
      };

      mockClient.channels.fetch = mock().mockResolvedValue(channelMock);

      await discordHandler.sendMessage('channel-123', 'Hello world!');

      expect(mockClient.channels.fetch).toHaveBeenCalledWith('channel-123');
      expect(channelMock.sendTyping).toHaveBeenCalled();
      expect(channelMock.send).toHaveBeenCalledWith('Hello world!');
    });

    it('should send direct message with typing simulation', async () => {
      const userMock = {
        id: 'user-123',
        username: 'TestUser',
        createDM: mock().mockResolvedValue({
          id: 'dm-channel-123'
        }),
        send: mock().mockResolvedValue(undefined)
      };

      mockClient.users.fetch = mock().mockResolvedValue(userMock);

      await discordHandler.sendDM('user-123', 'Hello in DM!');

      expect(mockClient.users.fetch).toHaveBeenCalledWith('user-123');
      expect(userMock.send).toHaveBeenCalledWith('Hello in DM!');
    });
  });

  describe('Typing Simulation', () => {
    it('should calculate typing delay based on response length', async () => {
      const channelMock = {
        id: 'channel-123',
        isTextBased: () => true,
        sendTyping: mock().mockResolvedValue(undefined)
      };

      mockClient.channels.fetch = mock().mockResolvedValue(channelMock);

      const startTime = Date.now();
      await discordHandler.simulateTyping('channel-123', 100); // 100 characters
      const endTime = Date.now();

      expect(channelMock.sendTyping).toHaveBeenCalled();
      // Should take at least 1 second (minimum delay)
      expect(endTime - startTime).toBeGreaterThanOrEqual(1000);
    });

    it('should respect custom typing options', async () => {
      const channelMock = {
        id: 'channel-123',
        isTextBased: () => true,
        sendTyping: mock().mockResolvedValue(undefined)
      };

      mockClient.channels.fetch = mock().mockResolvedValue(channelMock);

      const startTime = Date.now();
      await discordHandler.simulateTyping('channel-123', 50, {
        minDelay: 500,
        maxDelay: 2000,
        charactersPerSecond: 100
      });
      const endTime = Date.now();

      expect(endTime - startTime).toBeGreaterThanOrEqual(500);
      expect(endTime - startTime).toBeLessThan(2500); // Some buffer for execution time
    });
  });

  describe('Emoji Reactions', () => {
    it('should add emoji reaction to message', async () => {
      const messageMock = {
        id: 'message-123',
        react: mock().mockResolvedValue(undefined)
      };

      const channelMock = {
        id: 'channel-123',
        isTextBased: () => true,
        messages: {
          fetch: mock().mockResolvedValue(messageMock)
        }
      };

      mockClient.channels.fetch = mock().mockResolvedValue(channelMock);

      await discordHandler.addReaction('message-123', 'channel-123', '👍');

      expect(channelMock.messages.fetch).toHaveBeenCalledWith('message-123');
      expect(messageMock.react).toHaveBeenCalledWith('👍');
    });
  });

  describe('Image Processing', () => {
    it('should process image attachments', async () => {
      const imageAttachment = {
        id: 'attachment-123',
        name: 'test-image.jpg',
        contentType: 'image/jpeg',
        size: 1024000,
        url: 'https://example.com/image.jpg',
        width: 800,
        height: 600
      };

      const message = createMockMessage();
      
      // Should not throw error when processing images
      await expect(discordHandler.onImageUpload(message, [imageAttachment as any])).resolves.toBeUndefined();
    });

    it('should filter non-image attachments', async () => {
      const textAttachment = {
        id: 'attachment-456',
        name: 'document.txt',
        contentType: 'text/plain',
        size: 1024,
        url: 'https://example.com/document.txt'
      };

      const message = createMockMessage();
      
      // Should handle non-image attachments gracefully
      await expect(discordHandler.onImageUpload(message, [textAttachment as any])).resolves.toBeUndefined();
    });
  });
});

describe('MessageRouter', () => {
  let mockClient: Client;
  let messageRouter: MessageRouter;

  beforeEach(() => {
    mockClient = createMockClient();
    messageRouter = new MessageRouter(mockClient);
  });

  it('should initialize with default options', () => {
    const options = messageRouter.getOptions();
    expect(options.enableMentionHandling).toBe(true);
    expect(options.enableDirectMessageHandling).toBe(true);
    expect(options.enableImageProcessing).toBe(true);
    expect(options.enableEmojiReactions).toBe(true);
  });

  it('should route mention messages correctly', async () => {
    const mentionMessage = {
      id: 'message-123',
      content: '@Julia hello!',
      authorId: 'user-123',
      channelId: 'channel-123',
      guildId: 'guild-123',
      timestamp: new Date(),
      isMention: true,
      isDirectMessage: false,
      attachments: [],
      author: {
        id: 'user-123',
        username: 'TestUser',
        displayName: 'Test User',
        bot: false
      }
    };

    // Should not throw error when routing mention
    await expect(messageRouter.routeMessage(mentionMessage)).resolves.toBeUndefined();
  });

  it('should route direct messages correctly', async () => {
    const dmMessage = {
      id: 'message-456',
      content: 'Hello Julia!',
      authorId: 'user-123',
      channelId: 'dm-channel-123',
      timestamp: new Date(),
      isMention: false,
      isDirectMessage: true,
      attachments: [],
      author: {
        id: 'user-123',
        username: 'TestUser',
        displayName: 'Test User',
        bot: false
      }
    };

    // Should not throw error when routing DM
    await expect(messageRouter.routeMessage(dmMessage)).resolves.toBeUndefined();
  });

  it('should route image attachment messages correctly', async () => {
    const imageMessage = {
      id: 'message-789',
      content: 'Check this out!',
      authorId: 'user-123',
      channelId: 'channel-123',
      guildId: 'guild-123',
      timestamp: new Date(),
      isMention: false,
      isDirectMessage: false,
      attachments: [{
        id: 'attachment-123',
        url: 'https://example.com/image.jpg',
        filename: 'image.jpg',
        contentType: 'image/jpeg',
        size: 1024000
      }],
      author: {
        id: 'user-123',
        username: 'TestUser',
        displayName: 'Test User',
        bot: false
      }
    };

    // Should not throw error when routing image message
    await expect(messageRouter.routeMessage(imageMessage)).resolves.toBeUndefined();
  });

  it('should update router options', () => {
    messageRouter.updateOptions({ enableMentionHandling: false });
    const options = messageRouter.getOptions();
    expect(options.enableMentionHandling).toBe(false);
  });
});

describe('DefaultDiscordErrorHandler', () => {
  let errorHandler: DefaultDiscordErrorHandler;

  beforeEach(() => {
    errorHandler = new DefaultDiscordErrorHandler();
  });

  it('should handle rate limit errors', async () => {
    const rateLimitError = {
      code: 429,
      retryAfter: 1000
    };

    const startTime = Date.now();
    await errorHandler.handleRateLimit(rateLimitError);
    const endTime = Date.now();

    // Should wait for the retry after time
    expect(endTime - startTime).toBeGreaterThanOrEqual(1000);
  });

  it('should handle permission errors', async () => {
    const permissionError = {
      code: 50013,
      message: 'Missing Permissions'
    };

    // Should not throw error
    await expect(errorHandler.handlePermissionError(permissionError)).resolves.toBeUndefined();
  });

  it('should route errors to appropriate handlers', async () => {
    const rateLimitError = { code: 429, retryAfter: 100 };
    const permissionError = { code: 50013 };
    const unknownError = { code: 'UNKNOWN_ERROR' };

    // Should handle different error types without throwing
    await expect(errorHandler.handleDiscordError(rateLimitError)).resolves.toBeUndefined();
    await expect(errorHandler.handleDiscordError(permissionError)).resolves.toBeUndefined();
    await expect(errorHandler.handleDiscordError(unknownError)).resolves.toBeUndefined();
  });
});