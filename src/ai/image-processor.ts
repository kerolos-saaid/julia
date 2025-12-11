/**
 * Image Processing and Commentary System
 * Handles image analysis with Julia's personality-aware commentary
 */

import { AIProvider, GenerationOptions } from './interfaces.js';
import { PersonalityPromptSystem, PersonalityContext } from './personality.js';

export interface ImageProcessingOptions {
  maxRetries?: number;
  timeout?: number;
  fallbackResponse?: string;
}

export interface ImageAnalysisResult {
  commentary: string;
  processingTime: number;
  success: boolean;
  error?: string;
}

export class ImageProcessor {
  private provider: AIProvider;
  private personalitySystem: PersonalityPromptSystem;

  constructor(provider: AIProvider) {
    this.provider = provider;
    this.personalitySystem = new PersonalityPromptSystem();
  }

  /**
   * Process an image and generate Julia's personality-consistent commentary
   */
  async processImage(
    imageUrl: string,
    context: PersonalityContext = {},
    options: ImageProcessingOptions = {}
  ): Promise<ImageAnalysisResult> {
    const startTime = Date.now();
    const maxRetries = options.maxRetries || 2;
    const timeout = options.timeout || 30000; // 30 seconds

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // Check if we should ignore during sleep mode
        const responseOptions = this.personalitySystem.getResponseOptions(context);
        if (responseOptions.shouldIgnore) {
          return {
            commentary: this.getSleepModeImageResponse(),
            processingTime: Date.now() - startTime,
            success: true
          };
        }

        // Generate personality-aware image analysis prompt
        const imagePrompt = this.personalitySystem.generateImagePrompt(
          "Look at this image and give your honest reaction/comment in your typical style",
          context
        );

        // Configure generation options based on personality context
        const generationOptions: GenerationOptions = {
          enableGoogleSearch: false, // Don't need search for image analysis
          thinkingLevel: 'MEDIUM',
          temperature: responseOptions.temperature,
          maxTokens: responseOptions.shouldBeShort ? 200 : 500,
        };

        // Process the image with timeout
        const commentary = await this.processWithTimeout(
          () => this.provider.generateTextWithImage(imagePrompt, imageUrl, generationOptions),
          timeout
        );

        return {
          commentary: this.sanitizeResponse(commentary),
          processingTime: Date.now() - startTime,
          success: true
        };

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        // If this is the last attempt, return error result
        if (attempt === maxRetries) {
          return {
            commentary: this.getFallbackResponse(options.fallbackResponse, context),
            processingTime: Date.now() - startTime,
            success: false,
            error: errorMessage
          };
        }

        // Log the attempt and continue to next retry
        console.warn(`Image processing attempt ${attempt} failed: ${errorMessage}`);
        
        // Wait before retry (exponential backoff)
        await this.delay(Math.pow(2, attempt - 1) * 1000);
      }
    }

    // This should never be reached, but TypeScript requires it
    return {
      commentary: this.getFallbackResponse(options.fallbackResponse, context),
      processingTime: Date.now() - startTime,
      success: false,
      error: 'Max retries exceeded'
    };
  }

  /**
   * Validate image URL and format before processing
   */
  async validateImage(imageUrl: string): Promise<{
    isValid: boolean;
    format?: string;
    size?: number;
    error?: string;
  }> {
    try {
      const response = await fetch(imageUrl, { method: 'HEAD' });
      
      if (!response.ok) {
        return {
          isValid: false,
          error: `HTTP ${response.status}: ${response.statusText}`
        };
      }

      const contentType = response.headers.get('content-type');
      const contentLength = response.headers.get('content-length');

      // Check if it's a supported image format
      const supportedFormats = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
      if (!contentType || !supportedFormats.some(format => contentType.includes(format))) {
        return {
          isValid: false,
          error: `Unsupported format: ${contentType}`
        };
      }

      // Check file size (Discord has limits)
      const maxSize = 25 * 1024 * 1024; // 25MB Discord limit
      if (contentLength && parseInt(contentLength) > maxSize) {
        return {
          isValid: false,
          error: `File too large: ${contentLength} bytes`
        };
      }

      return {
        isValid: true,
        format: contentType,
        size: contentLength ? parseInt(contentLength) : undefined
      };

    } catch (error) {
      return {
        isValid: false,
        error: error instanceof Error ? error.message : 'Validation failed'
      };
    }
  }

  /**
   * Generate contextual image commentary based on relationship and mood
   */
  private generateContextualPrompt(context: PersonalityContext): string {
    const basePrompts = [
      "What do you think about this image?",
      "React to this image naturally",
      "Give your honest opinion about this",
      "What's your take on this image?"
    ];

    // Add relationship-specific context
    if (context.userRelationshipStatus === 'Crush' || context.userRelationshipStatus === 'Boyfriend') {
      return "Your crush/boyfriend sent you this image. React naturally with your personality.";
    }

    if (context.userRelationshipStatus === 'Stranger') {
      return "A stranger sent this image. Be a bit more reserved but still show your personality.";
    }

    return basePrompts[Math.floor(Math.random() * basePrompts.length)] || "React to this image naturally";
  }

  /**
   * Get sleep mode response for images
   */
  private getSleepModeImageResponse(): string {
    const sleepResponses = [
      "mesh shayfa 7aga ana na3sa",
      "ba3dein ya 3am sib el nas tnam",
      "msh delwa2ty",
      "😴",
      "zzz",
      "na3sa ya 3am"
    ];

    return sleepResponses[Math.floor(Math.random() * sleepResponses.length)] || "😴";
  }

  /**
   * Get fallback response when image processing fails
   */
  private getFallbackResponse(customFallback?: string, context: PersonalityContext = {}): string {
    if (customFallback) {
      return customFallback;
    }

    // Personality-appropriate fallback responses
    const fallbackResponses = [
      "msh shayfa el sora dih",
      "el sora msh fat7a 3andy",
      "eh dah msh ban lya",
      "sora eh dih",
      "🤷‍♀️",
      "mesh wa2fa 3al sora",
      "try again ya 3am"
    ];

    // More polite fallback for high romance relationships
    if (context.romanceScore && context.romanceScore > 75) {
      const politeFallbacks = [
        "7abiby msh shayfa el sora",
        "baby el sora msh fat7a",
        "mesh wa2fa 3al sora ya 7abiby"
      ];
      return politeFallbacks[Math.floor(Math.random() * politeFallbacks.length)] || "7abiby msh shayfa el sora";
    }

    return fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)] || "msh shayfa 7aga";
  }

  /**
   * Sanitize and clean up the AI response
   */
  private sanitizeResponse(response: string): string {
    // Remove any system messages or unwanted prefixes
    let cleaned = response.trim();
    
    // Remove common AI response prefixes
    const prefixesToRemove = [
      'As Julia,',
      'Julia:',
      'Response:',
      'I think',
      'In my opinion',
      'Looking at this image'
    ];

    for (const prefix of prefixesToRemove) {
      if (cleaned.toLowerCase().startsWith(prefix.toLowerCase())) {
        cleaned = cleaned.substring(prefix.length).trim();
      }
    }

    // Ensure response isn't too long
    if (cleaned.length > 500) {
      cleaned = cleaned.substring(0, 497) + '...';
    }

    return cleaned;
  }

  /**
   * Process with timeout to prevent hanging
   */
  private async processWithTimeout<T>(
    operation: () => Promise<T>,
    timeoutMs: number
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Operation timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      operation()
        .then(result => {
          clearTimeout(timer);
          resolve(result);
        })
        .catch(error => {
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  /**
   * Simple delay utility for retries
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Check if image processing should be attempted based on context
   */
  shouldProcessImage(context: PersonalityContext = {}): boolean {
    // Always process images unless in deep sleep mode
    const responseOptions = this.personalitySystem.getResponseOptions(context);
    
    // Even in sleep mode, sometimes react to images (20% chance)
    if (responseOptions.shouldIgnore) {
      return Math.random() < 0.2;
    }

    return true;
  }
}