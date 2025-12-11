import { config } from 'dotenv';

// Load environment variables
config();

/**
 * Collect all Gemini API keys from environment variables
 * Looks for GEMINI_API_KEY, GEMINI_API_KEY0, GEMINI_API_KEY1, etc.
 */
function getGeminiApiKeys(): string[] {
  const keys: string[] = [];

  // Add primary key if it exists
  if (process.env.GEMINI_API_KEY) {
    keys.push(process.env.GEMINI_API_KEY);
  }

  // Add numbered keys (GEMINI_API_KEY0, GEMINI_API_KEY1, etc.)
  for (let i = 0; i < 10; i++) { // Check up to 10 keys
    const key = process.env[`GEMINI_API_KEY${i}`];
    if (key && !keys.includes(key)) { // Avoid duplicates
      keys.push(key);
    }
  }

  return keys.filter(key => key.trim() !== ''); // Remove empty keys
}

/**
 * Get admin user IDs from environment variables
 * Looks for ADMIN_USER_IDS as comma-separated list
 */
function getAdminUserIds(): string[] {
  const adminIds = process.env.ADMIN_USER_IDS;
  if (!adminIds) {
    return [];
  }

  return adminIds.split(',').map(id => id.trim()).filter(id => id !== '');
}

/**
 * Check if a model supports Google Search
 * Gemma models don't support Google Search
 */
function supportsGoogleSearch(model: string): boolean {
  // Gemma models don't support Google Search
  if (model.startsWith('gemma-')) {
    return false;
  }
  // All Gemini models support Google Search
  return true;
}

export interface BotConfig {
  discord: {
    token: string;
    clientId: string;
  };
  ai: {
    provider: 'gemini';
    gemini: {
      apiKey: string;
      apiKeys: string[];
      model: 'gemini-2.5-pro' | 'gemini-2.5-flash' | 'gemini-2.5-flash-lite' | 'gemini-2.0-flash' | 'gemini-2.0-flash-exp' | 'gemini-3-pro-preview' | 'gemini-1.5-flash' | 'gemini-1.5-pro' | 'gemma-3-27b-it';
      enableGoogleSearch: boolean;
      thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
      disableSafetyFilters: boolean;
      useFallback: boolean;
    };
  };
  supabase: {
    url: string;
    anonKey: string;
    serviceRoleKey: string;
  };
  bot: {
    personalityMode: string;
    cairoTimezone: string;
    responseProbabilityKeyword: number;
    responseProbabilityBaseline: number;
    adminUserIds: string[];
    sleepModeEnabled: boolean;
  };
  development: {
    nodeEnv: string;
    logLevel: string;
  };
}

// Get the model from environment with fallback
const selectedModel = (process.env.GEMINI_MODEL as 'gemini-2.5-pro' | 'gemini-2.5-flash' | 'gemini-2.5-flash-lite' | 'gemini-2.0-flash' | 'gemini-2.0-flash-exp' | 'gemini-3-pro-preview' | 'gemini-1.5-flash' | 'gemini-1.5-pro' | 'gemma-3-27b-it') || 'gemma-3-27b-it';

export const botConfig: BotConfig = {
  discord: {
    token: process.env.DISCORD_BOT_TOKEN || '',
    clientId: process.env.DISCORD_CLIENT_ID || '',
  },
  ai: {
    provider: 'gemini',
    gemini: {
      apiKey: process.env.GEMINI_API_KEY || '',
      apiKeys: getGeminiApiKeys(),
      model: selectedModel,
      enableGoogleSearch: process.env.GEMINI_ENABLE_SEARCH === 'true' && supportsGoogleSearch(selectedModel),
      thinkingLevel: (process.env.GEMINI_THINKING_LEVEL as 'LOW' | 'MEDIUM' | 'HIGH') || 'HIGH',
      disableSafetyFilters: process.env.GEMINI_DISABLE_SAFETY === 'true',
      useFallback: process.env.GEMINI_USE_FALLBACK !== 'false', // Default to true
    },
  },
  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  },
  bot: {
    personalityMode: process.env.BOT_PERSONALITY_MODE || 'development',
    cairoTimezone: process.env.CAIRO_TIMEZONE || 'Africa/Cairo',
    responseProbabilityKeyword: parseFloat(process.env.RESPONSE_PROBABILITY_KEYWORD || '0.3'),
    responseProbabilityBaseline: parseFloat(process.env.RESPONSE_PROBABILITY_BASELINE || '0.01'),
    adminUserIds: getAdminUserIds(),
    sleepModeEnabled: process.env.SLEEP_MODE_ENABLED !== 'false', // Default to true
  },
  development: {
    nodeEnv: process.env.NODE_ENV || 'development',
    logLevel: process.env.LOG_LEVEL || 'debug',
  },
};

// Validation function to ensure required environment variables are set
export function validateConfig(): void {
  const requiredFields = [
    'discord.token',
    'discord.clientId',
    'supabase.url',
    'supabase.anonKey',
    'supabase.serviceRoleKey',
  ];

  const missingFields: string[] = [];

  for (const field of requiredFields) {
    const keys = field.split('.');
    let value: any = botConfig;

    for (const key of keys) {
      value = value[key];
    }

    if (!value || value === '') {
      missingFields.push(field);
    }
  }

  // Special validation for Gemini API keys
  if (botConfig.ai.gemini.apiKeys.length === 0) {
    missingFields.push('ai.gemini.apiKeys (no valid API keys found)');
  }

  if (missingFields.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingFields.join(', ')}\n` +
      'Please check your .env file and ensure all required variables are set.\n' +
      `Found ${botConfig.ai.gemini.apiKeys.length} Gemini API key(s): ${botConfig.ai.gemini.apiKeys.map((key, i) => `Key ${i + 1}: ${key.substring(0, 10)}...`).join(', ')}`
    );
  }

  console.log(`✅ Configuration validated successfully`);
  console.log(`🔑 Found ${botConfig.ai.gemini.apiKeys.length} Gemini API key(s)`);
  console.log(`🔄 Fallback mode: ${botConfig.ai.gemini.useFallback ? 'Enabled' : 'Disabled'}`);
  console.log(`🔍 Google Search: ${botConfig.ai.gemini.enableGoogleSearch ? 'Enabled' : 'Disabled'} (Model: ${botConfig.ai.gemini.model})`);
}