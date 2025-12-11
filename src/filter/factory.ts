/**
 * Smart Filter Factory
 * Creates configured Smart Filter instances with default Julia bot settings
 */

import type { SmartFilterConfig } from './interfaces.js';
import { SmartFilter } from './smart-filter.js';
import { botConfig } from '../config.js';

/**
 * Julia's name variations for detection
 * All possible ways users might mention Julia's name
 */
const JULIA_NAME_KEYWORDS = [
  // English variations
  'julia', 'Julie', 'jul', 'juju', 'jules',
  
  // Arabic variations
  'جوليا', 'جولي', 'جول', 'جوجو',
  
  // Franco-Arabic variations
  'goulia', 'goolia', 'golia', 'julia', 'jolya', 'jolia',
  
  // Mixed variations users might type
  'چوليا', 'چولي', 'چول'
];

/**
 * Default trigger keywords for Julia bot
 * Categories: movies, songs, toxic behavior, love, known user names
 */
const DEFAULT_TRIGGER_KEYWORDS = [
  // Julia's name variations (high priority)
  ...JULIA_NAME_KEYWORDS,
  
  // Movies and entertainment
  'movie', 'film', 'cinema', 'netflix', 'disney', 'marvel', 'dc', 'anime', 'series', 'show',
  'فيلم', 'سينما', 'مسلسل', 'انمي',
  
  // Music and songs
  'song', 'music', 'singer', 'album', 'spotify', 'youtube', 'playlist', 'concert',
  'اغنية', 'موسيقى', 'مغني', 'البوم',
  
  // Toxic behavior keywords
  'toxic', 'drama', 'fight', 'argue', 'hate', 'angry', 'mad', 'stupid', 'idiot',
  'غبي', 'زعلان', 'متضايق', 'مشاكل',
  
  // Love and relationships
  'love', 'crush', 'boyfriend', 'girlfriend', 'date', 'relationship', 'heart', 'kiss',
  'حب', 'حبيب', 'حبيبة', 'قلب', 'عشق',
  
  // Common Franco expressions
  'ya', 'enta', 'enti', 'ana', 'eh', 'ايه', 'ازيك', 'ازيكم', 'اهلا', 'سلام',
  '7abibi', '7abibti', 'ya3ni', 'khalas', 'yalla', 'mesh', 'mish', 'ردي', 'بنتي', 'يابنتي', 'يا بنتي',
  
  // Gaming and tech
  'game', 'gaming', 'pc', 'mobile', 'app', 'website', 'code', 'programming',
  'لعبة', 'جيمنج', 'كمبيوتر', 'موبايل',
  
  // Food and lifestyle
  'food', 'eat', 'restaurant', 'coffee', 'tea', 'pizza', 'burger',
  'اكل', 'طعام', 'قهوة', 'شاي', 'مطعم',
  
  // Common Egyptian slang
  'koshary', 'ful', 'ta3meya', 'baladi', 'sa7el', 'gamed', 'mesh keda',
  'كشري', 'فول', 'طعمية', 'بلدي', 'ساحل', 'جامد'
];

/**
 * Create a Smart Filter instance with Julia bot configuration
 */
export function createSmartFilter(overrides?: Partial<SmartFilterConfig>): SmartFilter {
  const defaultConfig: SmartFilterConfig = {
    keywordProbability: botConfig.bot.responseProbabilityKeyword, // 30% from config
    baselineProbability: botConfig.bot.responseProbabilityBaseline, // 1% from config
    spamThreshold: 10, // 10 messages per minute
    entropyWindow: 5, // 5 minute window
    triggerKeywords: DEFAULT_TRIGGER_KEYWORDS,
    randomSeed: undefined // No seed for production randomness
  };

  const config = { ...defaultConfig, ...overrides };
  return new SmartFilter(config);
}

/**
 * Create a Smart Filter instance for testing with reproducible randomness
 */
export function createTestSmartFilter(
  seed: number = 12345, 
  overrides?: Partial<SmartFilterConfig>
): SmartFilter {
  const testConfig: SmartFilterConfig = {
    keywordProbability: 0.3, // 30%
    baselineProbability: 0.01, // 1%
    spamThreshold: 5, // Lower threshold for testing
    entropyWindow: 2, // Shorter window for testing
    triggerKeywords: ['test', 'keyword', 'movie', 'love', 'ya', '7abibi'],
    randomSeed: seed
  };

  const config = { ...testConfig, ...overrides };
  return new SmartFilter(config);
}

/**
 * Get Julia's name keywords for name detection
 */
export function getJuliaNameKeywords(): string[] {
  return [...JULIA_NAME_KEYWORDS];
}

/**
 * Check if message contains Julia's name
 */
export function containsJuliaName(message: string): boolean {
  const lowerMessage = message.toLowerCase();
  return JULIA_NAME_KEYWORDS.some(name => 
    lowerMessage.includes(name.toLowerCase())
  );
}

/**
 * Get default trigger keywords
 */
export function getDefaultTriggerKeywords(): string[] {
  return [...DEFAULT_TRIGGER_KEYWORDS];
}

/**
 * Create Smart Filter with custom keywords
 */
export function createSmartFilterWithKeywords(
  customKeywords: string[], 
  overrides?: Partial<SmartFilterConfig>
): SmartFilter {
  const config: Partial<SmartFilterConfig> = {
    triggerKeywords: [...DEFAULT_TRIGGER_KEYWORDS, ...customKeywords],
    ...overrides
  };
  
  return createSmartFilter(config);
}

/**
 * Create Smart Filter for development with enhanced logging
 */
export function createDevelopmentSmartFilter(overrides?: Partial<SmartFilterConfig>): SmartFilter {
  const devConfig: Partial<SmartFilterConfig> = {
    spamThreshold: 15, // Higher threshold for development
    entropyWindow: 3, // Shorter window for faster testing
    ...overrides
  };
  
  const filter = createSmartFilter(devConfig);
  
  // Add development logging
  const originalAnalyze = filter.analyzeMessage.bind(filter);
  filter.analyzeMessage = async (message: string, channelId: string, isMentioned: boolean) => {
    const result = await originalAnalyze(message, channelId, isMentioned);
    
    if (botConfig.development.logLevel === 'debug') {
      console.log(`[SmartFilter] Message: "${message}" -> Response: ${result.shouldRespond} (${(result.probability * 100).toFixed(1)}%)`);
    }
    
    return result;
  };
  
  return filter;
}