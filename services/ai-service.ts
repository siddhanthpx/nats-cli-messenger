import { Message } from '../src/types';
import { Colors } from '../src/util';
import { OpenAI } from 'openai';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// You can swap this for any LLM API (OpenAI, Ollama, etc.)
export class AIService {
  private openai: OpenAI;

  constructor(apiKey?: string) {
    this.openai = new OpenAI({ apiKey: apiKey || OPENAI_API_KEY });
  }

  /**
   * Get AI-generated response for a message using OpenAI API
   */
  async getAIResponse(prompt: string, options?: { model?: string }): Promise<string> {
    try {
      const model = options?.model || 'gpt-3.5-turbo';
      const response = await this.openai.chat.completions.create({
        model,
        messages: [
          { role: 'system', content: 'You are a helpful assistant.' },
          { role: 'user', content: prompt }
        ],
        max_tokens: 150
      });
      return response.choices[0]?.message?.content?.trim() || 'No response.';
    } catch (error: any) {
      return `Error from OpenAI: ${error.message || error}`;
    }
  }

  /**
   * Optionally format AI messages for display
   */
  formatAIMessage(content: string): string {
    return Colors.colorize(`[AI] ${content}`, Colors.bright);
  }
}
