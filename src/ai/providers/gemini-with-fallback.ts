import { 
  GoogleGenerativeAI, 
  GenerativeModel, 
  Part,
  HarmCategory,
  HarmBlockThreshold,
  SafetySetting
} from '@google/generative-ai';
import { AIProvider, GenerationOptions, AIConfig } from '../interfaces.js';
import { GeminiModel, GeminiConfig } from './gemini.js';

export interface APIKeyStatus {
  key: string;
  isActive: boolean;
  lastError?: string;
  lastErrorTime?: Date;
  quotaResetTime?: Date;
  requestCount: number;
  errorCount: number;
}

export interface GeminiFallbackConfig extends Omit<GeminiConfig, 'apiKey'> {
  apiKeys: string[];
  maxRetries?: number;
  retryDelay?: number;
  quotaResetHours?: number;
}

export class GeminiProviderWithFallback implements AIProvider {
  private apiKeyStatuses: APIKeyStatus[];
  private currentKeyIndex: number = 0;
  private config: GeminiFallbackConfig;
  private maxRetries: number;
  private retryDelay: number;
  private quotaResetHours: number;

  constructor(config: GeminiFallbackConfig) {
    if (!config.apiKeys || config.apiKeys.length === 0) {
      throw new Error('At least one Gemini API key is required');
    }

    this.config = config;
    this.maxRetries = config.maxRetries ?? 3;
    this.retryDelay = config.retryDelay ?? 1000;
    this.quotaResetHours = config.quotaResetHours ?? 24;

    // Initialize API key statuses
    this.apiKeyStatuses = config.apiKeys.map(key => ({
      key,
      isActive: true,
      requestCount: 0,
      errorCount: 0,
    }));

    console.log(`🔑 Initialized Gemini provider with ${config.apiKeys.length} API keys`);
  }

  async generateText(prompt: string, options?: GenerationOptions): Promise<string> {
    console.log("the prompt is: " + prompt);
    console.log("the options are: " + JSON.stringify(options));
    return this.executeWithFallback(async (genAI, model) => {
      const generationConfig = this.buildGenerationConfig(options);
      const tools = this.buildTools(options);
      const safetySettings = this.buildSafetySettings(options);
      // Note: thinkingConfig is experimental and not currently supported
      // const thinkingConfig = this.buildThinkingConfig(options);
      
      const requestConfig: any = {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig,
      };

      if (tools.length > 0) {
        requestConfig.tools = tools;
      }

      if (safetySettings.length > 0) {
        requestConfig.safetySettings = safetySettings;
      }

      // Note: thinkingConfig is experimental and not currently supported
      // if (thinkingConfig) {
      //   requestConfig.thinkingConfig = thinkingConfig;
      // }

      const result = await model.generateContent(requestConfig);
      const response = await result.response;
      const text = response.text();
      
      if (!text) {
        throw new Error('Empty response from Gemini API');
      }

      return text;
    });
  }

  async generateTextWithImage(prompt: string, imageUrl: string, options?: GenerationOptions): Promise<string> {
    return this.executeWithFallback(async (genAI, model) => {
      const generationConfig = this.buildGenerationConfig(options);
      const tools = this.buildTools(options);
      const safetySettings = this.buildSafetySettings(options);
      // Note: thinkingConfig is experimental and not currently supported
      // const thinkingConfig = this.buildThinkingConfig(options);
      
      // Fetch image data
      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        throw new Error(`Failed to fetch image: ${imageResponse.statusText}`);
      }
      
      const imageBuffer = await imageResponse.arrayBuffer();
      const mimeType = imageResponse.headers.get('content-type') || 'image/jpeg';
      
      const imagePart: Part = {
        inlineData: {
          data: Buffer.from(imageBuffer).toString('base64'),
          mimeType,
        },
      };

      const requestConfig: any = {
        contents: [{ 
          role: 'user', 
          parts: [
            { text: prompt },
            imagePart
          ] 
        }],
        generationConfig,
      };

      if (tools.length > 0) {
        requestConfig.tools = tools;
      }

      if (safetySettings.length > 0) {
        requestConfig.safetySettings = safetySettings;
      }

      // Note: thinkingConfig is experimental and not currently supported
      // if (thinkingConfig) {
      //   requestConfig.thinkingConfig = thinkingConfig;
      // }

      const result = await model.generateContent(requestConfig);
      const response = await result.response;
      const text = response.text();
      
      if (!text) {
        throw new Error('Empty response from Gemini API');
      }

      return text;
    });
  }

  async generateEmbedding(text: string): Promise<number[]> {
    return this.executeWithFallback(async (genAI) => {
      const embeddingModel = genAI.getGenerativeModel({ model: 'text-embedding-004' });
      const result = await embeddingModel.embedContent(text);
      
      if (!result.embedding || !result.embedding.values) {
        throw new Error('Invalid embedding response from Gemini API');
      }

      return result.embedding.values;
    });
  }

  private async executeWithFallback<T>(
    operation: (genAI: GoogleGenerativeAI, model: GenerativeModel) => Promise<T>
  ): Promise<T> {
    let lastError: Error | null = null;
    let attempts = 0;

    // Try each available API key
    for (let keyAttempt = 0; keyAttempt < this.apiKeyStatuses.length; keyAttempt++) {
      const keyStatus = this.getCurrentKeyStatus();
      
      if (!keyStatus.isActive) {
        this.rotateToNextKey();
        continue;
      }

      // Try the current key with retries
      for (let retry = 0; retry < this.maxRetries; retry++) {
        attempts++;
        
        try {
          const genAI = new GoogleGenerativeAI(keyStatus.key);
          const model = genAI.getGenerativeModel({ model: this.config.model });
          
          console.log(`🔄 Attempt ${attempts}: Using API key ${this.currentKeyIndex + 1}/${this.apiKeyStatuses.length} (retry ${retry + 1}/${this.maxRetries})`);
          
          const result = await operation(genAI, model);
          
          // Success! Update statistics
          keyStatus.requestCount++;
          keyStatus.errorCount = 0; // Reset error count on success
          
          console.log(`✅ Request successful with API key ${this.currentKeyIndex + 1}`);
          return result;
          
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error));
          keyStatus.errorCount++;
          keyStatus.lastError = lastError.message;
          keyStatus.lastErrorTime = new Date();
          
          console.log(`❌ Error with API key ${this.currentKeyIndex + 1}: ${lastError.message}`);
          
          // Check if this is a quota/rate limit error
          if (this.isQuotaError(lastError)) {
            console.log(`🚫 Quota exceeded for API key ${this.currentKeyIndex + 1}, marking as inactive`);
            keyStatus.isActive = false;
            keyStatus.quotaResetTime = new Date(Date.now() + this.quotaResetHours * 60 * 60 * 1000);
            break; // Don't retry this key, move to next one
          }
          
          // For other errors, wait before retrying
          if (retry < this.maxRetries - 1) {
            console.log(`⏳ Waiting ${this.retryDelay}ms before retry...`);
            await this.sleep(this.retryDelay);
          }
        }
      }
      
      // Move to next key after exhausting retries for current key
      this.rotateToNextKey();
    }

    // All keys failed
    throw new Error(
      `All API keys failed after ${attempts} attempts. Last error: ${lastError?.message || 'Unknown error'}\n` +
      `Key statuses: ${this.getKeyStatusSummary()}`
    );
  }

  private getCurrentKeyStatus(): APIKeyStatus {
    const status = this.apiKeyStatuses[this.currentKeyIndex];
    if (!status) {
      throw new Error(`Invalid key index: ${this.currentKeyIndex}`);
    }
    return status;
  }

  private rotateToNextKey(): void {
    const previousIndex = this.currentKeyIndex;
    this.currentKeyIndex = (this.currentKeyIndex + 1) % this.apiKeyStatuses.length;
    
    if (this.currentKeyIndex !== previousIndex) {
      console.log(`🔄 Rotated from API key ${previousIndex + 1} to ${this.currentKeyIndex + 1}`);
    }
  }

  private isQuotaError(error: Error): boolean {
    const message = error.message.toLowerCase();
    return (
      message.includes('quota') ||
      message.includes('rate limit') ||
      message.includes('429') ||
      message.includes('resource_exhausted') ||
      message.includes('too many requests')
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private getKeyStatusSummary(): string {
    return this.apiKeyStatuses
      .map((status, index) => 
        `Key ${index + 1}: ${status.isActive ? 'Active' : 'Inactive'} (${status.requestCount} requests, ${status.errorCount} errors)`
      )
      .join(', ');
  }

  /**
   * Get detailed status of all API keys
   */
  public getAPIKeyStatuses(): APIKeyStatus[] {
    return this.apiKeyStatuses.map(status => ({ ...status })); // Return copy
  }

  /**
   * Get current active key index
   */
  public getCurrentKeyIndex(): number {
    return this.currentKeyIndex;
  }

  /**
   * Manually reactivate a specific API key (useful after quota reset)
   */
  public reactivateKey(keyIndex: number): void {
    if (keyIndex >= 0 && keyIndex < this.apiKeyStatuses.length) {
      const status = this.apiKeyStatuses[keyIndex];
      if (status) {
        status.isActive = true;
        status.errorCount = 0;
        status.lastError = undefined;
        status.quotaResetTime = undefined;
        console.log(`🔄 Manually reactivated API key ${keyIndex + 1}`);
      }
    }
  }

  /**
   * Reactivate keys that should have reset their quotas
   */
  public reactivateExpiredKeys(): void {
    const now = new Date();
    let reactivatedCount = 0;
    
    this.apiKeyStatuses.forEach((status, index) => {
      if (!status.isActive && status.quotaResetTime && now >= status.quotaResetTime) {
        status.isActive = true;
        status.errorCount = 0;
        status.lastError = undefined;
        status.quotaResetTime = undefined;
        reactivatedCount++;
        console.log(`🔄 Auto-reactivated API key ${index + 1} (quota should have reset)`);
      }
    });
    
    if (reactivatedCount > 0) {
      console.log(`✅ Reactivated ${reactivatedCount} API key(s) after quota reset`);
    }
  }

  /**
   * Get statistics about API key usage
   */
  public getUsageStatistics() {
    const totalRequests = this.apiKeyStatuses.reduce((sum, status) => sum + status.requestCount, 0);
    const totalErrors = this.apiKeyStatuses.reduce((sum, status) => sum + status.errorCount, 0);
    const activeKeys = this.apiKeyStatuses.filter(status => status.isActive).length;
    
    return {
      totalKeys: this.apiKeyStatuses.length,
      activeKeys,
      inactiveKeys: this.apiKeyStatuses.length - activeKeys,
      totalRequests,
      totalErrors,
      successRate: totalRequests > 0 ? ((totalRequests - totalErrors) / totalRequests) * 100 : 0,
      currentKeyIndex: this.currentKeyIndex,
      keyStatuses: this.getAPIKeyStatuses(),
    };
  }

  private buildGenerationConfig(options?: GenerationOptions) {
    return {
      temperature: options?.temperature ?? 0.7,
      topP: options?.topP ?? 0.95,
      maxOutputTokens: options?.maxTokens ?? 2048,
      stopSequences: options?.stopSequences ?? [],
    };
  }

  private buildTools(options?: GenerationOptions) {
    const tools: any[] = [];
    
    const enableSearch = options?.enableGoogleSearch ?? this.config.enableGoogleSearch ?? false;
    if (enableSearch) {
      tools.push({
        googleSearch: {}
      });
    }
    
    return tools;
  }

  private buildSafetySettings(options?: GenerationOptions): SafetySetting[] {
    const safetySettings = options?.safetySettings ?? this.config.defaultSafetySettings ?? [
      {
        category: HarmCategory.HARM_CATEGORY_HARASSMENT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
      {
        category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
        threshold: HarmBlockThreshold.BLOCK_NONE,
      },
    ];
    
    return safetySettings;
  }

  // Note: buildThinkingConfig is disabled as thinkingConfig is experimental and not currently supported
  // private buildThinkingConfig(options?: GenerationOptions) {
  //   const thinkingLevel = options?.thinkingLevel ?? this.config.defaultThinkingLevel;
  //   
  //   if (!thinkingLevel) {
  //     return undefined;
  //   }
  //   
  //   return {
  //     thinkingLevel,
  //   };
  // }
}