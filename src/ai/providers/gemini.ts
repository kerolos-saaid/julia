import {
  GoogleGenerativeAI,
  GenerativeModel,
  Part,
  HarmCategory,
  HarmBlockThreshold,
  SafetySetting
} from '@google/generative-ai';
import { AIProvider, GenerationOptions, AIConfig } from '../interfaces.js';

export type GeminiModel =
  // Gemini 2.5 Series (Recommended)
  | 'gemini-2.5-pro'
  | 'gemini-2.5-flash'
  | 'gemini-2.5-flash-lite'
  // Gemini 2.0 Series
  | 'gemini-2.0-flash'
  | 'gemini-2.0-flash-exp'
  // Gemini 3.0 Preview
  | 'gemini-3-pro-preview'
  // Legacy 1.5 Series (still supported)
  | 'gemini-1.5-flash'
  | 'gemini-1.5-pro'
  // Gemma 3 Series (Open Source Models)
  | 'gemma-3-27b-it';

export interface GeminiConfig extends AIConfig {
  model: GeminiModel;
  enableGoogleSearch?: boolean;
  defaultThinkingLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  defaultSafetySettings?: SafetySetting[];
}

export class GeminiProvider implements AIProvider {
  private genAI: GoogleGenerativeAI;
  private model: GenerativeModel;
  private embeddingModel: GenerativeModel;
  private config: GeminiConfig;

  constructor(config: GeminiConfig) {
    if (!config.apiKey) {
      throw new Error('Gemini API key is required');
    }

    this.config = config;
    this.genAI = new GoogleGenerativeAI(config.apiKey);
    this.model = this.genAI.getGenerativeModel({ model: config.model });
    this.embeddingModel = this.genAI.getGenerativeModel({ model: 'text-embedding-004' });
  }

  async generateText(prompt: string, options?: GenerationOptions): Promise<string> {
    try {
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

      const result = await this.model.generateContent(requestConfig);

      const response = await result.response;
      const text = response.text();

      console.log(`🔍 [Gemini] Raw response: "${text}" (${text?.length || 0} chars)`);

      if (!text) {
        throw new Error('Empty response from Gemini API');
      }

      return text;
    } catch (error) {
      throw new Error(`Gemini text generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async generateTextWithImage(prompt: string, imageUrl: string, options?: GenerationOptions): Promise<string> {
    try {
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

      const result = await this.model.generateContent(requestConfig);

      const response = await result.response;
      const text = response.text();

      if (!text) {
        throw new Error('Empty response from Gemini API');
      }

      return text;
    } catch (error) {
      throw new Error(`Gemini image generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const result = await this.embeddingModel.embedContent(text);

      if (!result.embedding || !result.embedding.values) {
        throw new Error('Invalid embedding response from Gemini API');
      }

      return result.embedding.values;
    } catch (error) {
      throw new Error(`Gemini embedding generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private buildGenerationConfig(options?: GenerationOptions) {
    return {
      temperature: options?.temperature ?? 0.9,
      topP: options?.topP ?? 0.95,
      maxOutputTokens: options?.maxTokens ?? 2048,
      stopSequences: options?.stopSequences ?? [],
    };
  }

  private buildTools(options?: GenerationOptions) {
    const tools: any[] = [];

    // Add Google Search tool if enabled
    const enableSearch = options?.enableGoogleSearch ?? this.config.enableGoogleSearch ?? false;

    // Check if model supports Google Search (Gemma models do not)
    const isGemma = this.config.model.startsWith('gemma-');

    if (enableSearch && !isGemma) {
      tools.push({
        googleSearch: {}
      });
    }

    return tools;
  }

  private buildSafetySettings(options?: GenerationOptions): SafetySetting[] {
    // Use options safety settings, or fall back to config defaults, or use permissive defaults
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