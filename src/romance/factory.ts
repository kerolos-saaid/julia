/**
 * Romance Engine Factory
 * Creates and configures romance engine instances
 */

import { RomanceEngine } from './romance-engine.js';
import { DMSlideManager } from './dm-slide-manager.js';
import type { RomanceConfig } from './interfaces.js';
import type { IDiscordHandler } from '../discord/interfaces.js';

export class RomanceEngineFactory {
  /**
   * Create a romance engine with default Julia configuration
   */
  static createJuliaRomanceEngine(config?: Partial<RomanceConfig>): RomanceEngine {
    const defaultConfig: RomanceConfig = {
      nicknameThreshold: 75,
      dmSlideThreshold: 90,
      lateNightHours: {
        start: 22, // 10 PM Cairo time
        end: 2     // 2 AM Cairo time
      },
      scoreMultipliers: {
        compliment: 5,
        personalSharing: 8,
        initiatedConversation: 3,
        quickResponse: 2,
        emojiUsage: 1,
        questionAsked: 4,
        pastConversationReference: 6,
      },
      relationshipThresholds: {
        friend: 25,
        bestie: 50,
        crush: 75,
        boyfriend: 90,
      },
    };

    return new RomanceEngine({ ...defaultConfig, ...config });
  }

  /**
   * Create a DM slide manager with Julia-specific configuration
   */
  static createJuliaDMSlideManager(
    romanceEngine: RomanceEngine,
    discordHandler: IDiscordHandler
  ): DMSlideManager {
    return new DMSlideManager(romanceEngine, discordHandler, {
      lateNightStart: 22, // 10 PM Cairo time
      lateNightEnd: 2,    // 2 AM Cairo time
      publicMessageRequired: true, // Safety mechanism
      minTimeBetweenSlides: 12,    // 12 hours minimum
      maxSlidesPerDay: 1,          // Once per day max
      safetyDelayMin: 30,          // 30 seconds
      safetyDelayMax: 90,          // 90 seconds
    });
  }

  /**
   * Create a complete romance system (engine + DM slide manager)
   */
  static createCompleteRomanceSystem(
    discordHandler: IDiscordHandler,
    romanceConfig?: Partial<RomanceConfig>
  ): {
    romanceEngine: RomanceEngine;
    dmSlideManager: DMSlideManager;
  } {
    const romanceEngine = this.createJuliaRomanceEngine(romanceConfig);
    const dmSlideManager = this.createJuliaDMSlideManager(romanceEngine, discordHandler);

    return {
      romanceEngine,
      dmSlideManager
    };
  }
}