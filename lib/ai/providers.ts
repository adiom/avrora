import {
  customProvider,
  extractReasoningMiddleware,
  wrapLanguageModel,
} from 'ai';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { isTestEnvironment } from '../constants';
import {
  artifactModel,
  chatModel,
  reasoningModel,
  titleModel,
} from './models.test';

const openrouter = createOpenAICompatible({
  name: 'openrouter',
  baseURL: 'https://openrouter.ai/api/v1',
  headers: {
    Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
  },
  onRequest: (request) => {
    console.log('🚀 OpenRouter request started:', request.url);
    return request;
  },
  onResponse: (response) => {
    console.log('✅ OpenRouter response received:', response.status);
    return response;
  },
});

export const myProvider = isTestEnvironment
  ? customProvider({
      languageModels: {
        'chat-model': chatModel,
        'chat-model-reasoning': reasoningModel,
        'title-model': titleModel,
        'artifact-model': artifactModel,
      },
    })
  : customProvider({
      languageModels: {
        'chat-model': openrouter('openai/gpt-4.1-nano'),
        'chat-model-reasoning': wrapLanguageModel({
          model: openrouter('google/gemini-2.5-flash-preview:thinking'),
          middleware: extractReasoningMiddleware({ tagName: 'think' }),
        }),
        'title-model': openrouter('google/gemma-3-1b-it:free'),
        'artifact-model': openrouter('anthropic/claude-3.7-sonnet'),
        'small-model': openrouter('google/gemini-2.5-flash-preview'),
      },
    });
