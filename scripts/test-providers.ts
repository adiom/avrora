#!/usr/bin/env tsx

/**
 * Test script to check which AI providers are properly initialized
 */

import { config } from 'dotenv';
import { resolve } from 'node:path';

// Load environment variables
config({ path: resolve(process.cwd(), '.env.production') });

// Import providers
import { myProvider } from '@/lib/ai/providers';
const modelKeys = ['chat-model', 'lmstudio-model', 'sonar-pro', 'openai-gpt-5'];

modelKeys.forEach((key) => {
  try {
    const _model = myProvider.languageModel(key);
  } catch (_error) {}
});
