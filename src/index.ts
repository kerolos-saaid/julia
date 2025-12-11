import { Client, GatewayIntentBits } from 'discord.js';
import { botConfig, validateConfig } from './config.js';
import { DiscordHandler } from './discord/index.js';
import { AIProcessor } from './ai/processor.js';
import { DatabaseIntegrationService } from './database/database-integration-service.js';

async function main() {
  try {
    // Validate configuration
    validateConfig();
    
    console.log('🤖 Julia Discord Bot starting up...');
    
    // Create Discord client with required intents
    const client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent, // Requires privileged intent
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.GuildMessageReactions,
      ],
    });

    // Initialize AI processor
    const aiProcessor = new AIProcessor();
    
    // Initialize Database Integration Service
    console.log('🔗 Initializing database integration...');
    const databaseIntegration = new DatabaseIntegrationService({
      aiProvider: aiProcessor.getProvider()
    });
    
    // Connect database integration to AI processor
    aiProcessor.setDatabaseIntegration(databaseIntegration);
    
    // Initialize Discord handler with AI processor and database integration
    const discordHandler = new DiscordHandler(
      client, 
      undefined, // error handler
      aiProcessor, 
      botConfig.bot.adminUserIds, // admin user IDs
      databaseIntegration // database integration
    );

    // Basic event handlers
    client.once('clientReady', () => {
      console.log(`✅ Julia is online! Logged in as ${client.user?.tag}`);
      console.log(`📊 Connected to ${client.guilds.cache.size} server(s)`);
      
      // List all servers the bot is in
      client.guilds.cache.forEach(guild => {
        console.log(`🏠 Server: ${guild.name} (ID: ${guild.id}) - ${guild.memberCount} members`);
      });
    });

    // Debug: Log when bot joins a server
    client.on('guildCreate', (guild) => {
      console.log(`🎉 Joined new server: ${guild.name} (ID: ${guild.id})`);
    });

    // Login to Discord
    await client.login(botConfig.discord.token);
    
  } catch (error) {
    console.error('❌ Failed to start Julia Discord Bot:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down Julia Discord Bot...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Shutting down Julia Discord Bot...');
  process.exit(0);
});

// Start the bot
main().catch((error) => {
  console.error('❌ Unhandled error:', error);
  process.exit(1);
});