/**
 * Probability Gate Implementation
 * Handles mathematical probability distribution for keyword vs non-keyword messages
 */

import type { ProbabilityGate, SmartFilterConfig } from './interfaces.js';

export class ProbabilityGateImpl implements ProbabilityGate {
  private keywordProbability: number;
  private baselineProbability: number;
  private randomSeed?: number;
  private randomState: number;

  constructor(config: SmartFilterConfig) {
    this.keywordProbability = config.keywordProbability;
    this.baselineProbability = config.baselineProbability;
    this.randomSeed = config.randomSeed;
    this.randomState = this.randomSeed ?? Math.floor(Math.random() * 1000000);
  }

  /**
   * Determine if a message should trigger a response based on probability
   */
  shouldRespond(hasKeywords: boolean, randomValue?: number): boolean {
    const probability = this.getProbability(hasKeywords);
    const random = randomValue ?? this.generateRandomValue();
    
    return random < probability;
  }

  /**
   * Get the probability for a given message type
   */
  getProbability(hasKeywords: boolean): number {
    return hasKeywords ? this.keywordProbability : this.baselineProbability;
  }

  /**
   * Generate a random value for testing purposes
   * Uses Linear Congruential Generator for reproducible randomness when seeded
   */
  generateRandomValue(): number {
    if (this.randomSeed !== undefined) {
      // LCG formula: (a * seed + c) % m
      // Using values from Numerical Recipes: a=1664525, c=1013904223, m=2^32
      this.randomState = (1664525 * this.randomState + 1013904223) % 4294967296; // 2^32
      return Math.abs(this.randomState) / 4294967296; // Ensure positive value
    }
    
    return Math.random();
  }

  /**
   * Update probability configuration
   */
  updateProbabilities(keywordProbability: number, baselineProbability: number): void {
    this.keywordProbability = keywordProbability;
    this.baselineProbability = baselineProbability;
  }

  /**
   * Reset random seed for testing
   */
  resetSeed(seed?: number): void {
    this.randomSeed = seed;
    this.randomState = seed ?? Math.floor(Math.random() * 1000000);
  }

  /**
   * Get current probability configuration
   */
  getConfig(): { keywordProbability: number; baselineProbability: number } {
    return {
      keywordProbability: this.keywordProbability,
      baselineProbability: this.baselineProbability
    };
  }
}