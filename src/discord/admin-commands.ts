/**
 * Admin Commands Handler
 * Handles administrative commands for monitoring and managing the bot
 */

import type { DiscordMessage } from './interfaces.js';
import { AIProcessor } from '../ai/processor.js';
import { GeminiProviderWithFallback } from '../ai/providers/gemini-with-fallback.js';

export interface AdminCommandHandler {
  command: string;
  description: string;
  handler: (message: DiscordMessage, args: string[]) => Promise<string>;
  adminOnly?: boolean;
}

export class AdminCommands {
  private aiProcessor: AIProcessor;
  private adminUserIds: Set<string>;
  private commands: Map<string, AdminCommandHandler>;

  constructor(aiProcessor: AIProcessor, adminUserIds: string[] = []) {
    this.aiProcessor = aiProcessor;
    this.adminUserIds = new Set(adminUserIds);
    this.commands = new Map();
    
    this.setupCommands();
  }

  private setupCommands(): void {
    // API Key Status Command
    this.commands.set('apikeys', {
      command: 'apikeys',
      description: 'Show API key fallback status and statistics',
      adminOnly: true,
      handler: async (message: DiscordMessage, args: string[]) => {
        const stats = this.aiProcessor.getAPIKeyStatistics();
        
        if (!stats) {
          return '❌ Fallback provider not active. Using single API key mode.';
        }

        let response = '🔑 **API Key Status**\n\n';
        response += `📊 **Overview:**\n`;
        response += `• Total Keys: ${stats.totalKeys}\n`;
        response += `• Active Keys: ${stats.activeKeys}\n`;
        response += `• Inactive Keys: ${stats.inactiveKeys}\n`;
        response += `• Current Key: ${stats.currentKeyIndex + 1}/${stats.totalKeys}\n`;
        response += `• Total Requests: ${stats.totalRequests}\n`;
        response += `• Success Rate: ${stats.successRate.toFixed(2)}%\n\n`;

        response += `🔍 **Key Details:**\n`;
        stats.keyStatuses.forEach((status, index) => {
          const keyNum = index + 1;
          const statusIcon = status.isActive ? '✅' : '❌';
          const currentIcon = index === stats.currentKeyIndex ? '👈' : '';
          
          response += `${statusIcon} Key ${keyNum}: ${status.requestCount} requests, ${status.errorCount} errors ${currentIcon}\n`;
          
          if (!status.isActive && status.lastError) {
            response += `   └─ Error: ${status.lastError.substring(0, 50)}...\n`;
          }
          
          if (status.quotaResetTime) {
            const resetTime = new Date(status.quotaResetTime).toLocaleString();
            response += `   └─ Quota resets: ${resetTime}\n`;
          }
        });

        return response;
      }
    });

    // Reactivate API Key Command
    this.commands.set('reactivate', {
      command: 'reactivate',
      description: 'Reactivate a specific API key or all expired keys',
      adminOnly: true,
      handler: async (message: DiscordMessage, args: string[]) => {
        if (args.length === 0) {
          // Reactivate all expired keys
          this.aiProcessor.reactivateExpiredAPIKeys();
          return '🔄 Attempted to reactivate all expired API keys.';
        }

        const keyIndex = parseInt(args[0] || '0') - 1; // Convert to 0-based index
        if (isNaN(keyIndex)) {
          return '❌ Invalid key number. Use: `!reactivate <key_number>` or `!reactivate` for all expired keys.';
        }

        this.aiProcessor.reactivateAPIKey(keyIndex);
        return `🔄 Attempted to reactivate API key ${keyIndex + 1}.`;
      }
    });

    // Cost Metrics Command
    this.commands.set('costs', {
      command: 'costs',
      description: 'Show cost tracking and optimization metrics',
      adminOnly: true,
      handler: async (message: DiscordMessage, args: string[]) => {
        const timeframe = args[0] as 'hour' | 'day' | 'week' | 'month' || 'day';
        const costMetrics = this.aiProcessor.getCostMetrics(timeframe);
        const perfMetrics = this.aiProcessor.getPerformanceMetrics(timeframe);

        let response = `💰 **Cost Metrics (${timeframe})**\n\n`;
        response += `📊 **Usage:**\n`;
        response += `• Total Cost: $${costMetrics.totalCost.toFixed(4)}\n`;
        response += `• Total Requests: ${costMetrics.totalRequests}\n`;
        response += `• Avg Cost/Request: $${costMetrics.averageCostPerRequest.toFixed(6)}\n\n`;

        response += `⚡ **Performance:**\n`;
        response += `• Avg Response Time: ${perfMetrics.averageResponseTime.toFixed(0)}ms\n`;
        response += `• Success Rate: ${perfMetrics.successRate.toFixed(2)}%\n`;
        response += `• Total Errors: ${perfMetrics.totalRequests - Math.round(perfMetrics.totalRequests * perfMetrics.successRate / 100)}\n`;

        return response;
      }
    });

    // Sleep Mode Status Command
    this.commands.set('sleep', {
      command: 'sleep',
      description: 'Show sleep mode status and statistics',
      adminOnly: true,
      handler: async (message: DiscordMessage, args: string[]) => {
        const sleepInfo = this.aiProcessor.getSleepModeInfo();

        let response = '😴 **Sleep Mode Status**\n\n';
        response += `📊 **Current Status:**\n`;
        response += `• Active: ${sleepInfo.status.isActive ? 'Yes' : 'No'}\n`;
        response += `• Reason: ${sleepInfo.status.reason}\n`;
        response += `• Details: ${sleepInfo.status.reason}\n\n`;

        response += `📈 **Statistics:**\n`;
        response += `• Responses Suppressed: ${sleepInfo.statistics.responsesSuppressed}\n`;
        response += `• Cost Savings: $${sleepInfo.statistics.costSavings.toFixed(4)}\n`;
        response += `• Sleep Activations: ${sleepInfo.statistics.sleepModeActivations}\n`;

        return response;
      }
    });

    // Help Command
    this.commands.set('help', {
      command: 'help',
      description: 'Show available admin commands',
      adminOnly: false,
      handler: async (message: DiscordMessage, args: string[]) => {
        let response = '🤖 **Available Commands**\n\n';
        
        for (const [cmd, handler] of this.commands) {
          if (!handler.adminOnly || this.isAdmin(message.author.id)) {
            response += `• \`!${handler.command}\` - ${handler.description}\n`;
          }
        }

        if (!this.isAdmin(message.author.id)) {
          response += '\n*Some admin commands are hidden*';
        }

        return response;
      }
    });
  }

  /**
   * Check if a message is an admin command and process it
   */
  async processCommand(message: DiscordMessage): Promise<string | null> {
    const content = message.content.trim();
    
    // Check if message starts with command prefix
    if (!content.startsWith('!')) {
      return null;
    }

    // Parse command and arguments
    const parts = content.slice(1).split(/\s+/);
    const commandName = parts[0]?.toLowerCase();
    if (!commandName) {
      return null;
    }
    const args = parts.slice(1);

    // Find command handler
    const handler = this.commands.get(commandName);
    if (!handler) {
      return null; // Not a recognized command
    }

    // Check admin permissions
    if (handler.adminOnly && !this.isAdmin(message.author.id)) {
      return '❌ This command requires admin permissions.';
    }

    try {
      return await handler.handler(message, args);
    } catch (error) {
      console.error(`Error executing command ${commandName}:`, error);
      return `❌ Error executing command: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }
  }

  /**
   * Check if user is an admin
   */
  private isAdmin(userId: string): boolean {
    return this.adminUserIds.has(userId);
  }

  /**
   * Add admin user
   */
  addAdmin(userId: string): void {
    this.adminUserIds.add(userId);
  }

  /**
   * Remove admin user
   */
  removeAdmin(userId: string): void {
    this.adminUserIds.delete(userId);
  }

  /**
   * Get list of admin user IDs
   */
  getAdmins(): string[] {
    return Array.from(this.adminUserIds);
  }
}