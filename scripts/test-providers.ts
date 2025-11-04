#!/usr/bin/env tsx

/**
 * Test script to check which AI providers are properly initialized
 */

import { config } from 'dotenv';
import { resolve } from 'node:path';

// Load environment variables
config({ path: resolve(process.cwd(), '.env.production') });

console.log('Testing AI Providers...\n');

// Check environment variables
console.log('Environment Variables:');
console.log('OPENROUTER_API_KEY:', process.env.OPENROUTER_API_KEY ? '✓ Set' : '✗ Missing');
console.log('MEGALLM_API_KEY:', process.env.MEGALLM_API_KEY ? '✓ Set' : '✗ Missing');
console.log('SONAR_API_KEY:', process.env.SONAR_API_KEY ? '✓ Set' : '✗ Missing');
console.log();

// Import providers
import { myProvider } from '@/lib/ai/providers';

console.log('Provider object:', myProvider);
console.log('Provider type:', typeof myProvider);
console.log('Provider methods:', Object.keys(myProvider));

console.log('\nTesting model access:');
const modelKeys = ['chat-model', 'lmstudio-model', 'sonar-pro', 'openai-gpt-5'];

modelKeys.forEach(key => {
  try {
    const model = myProvider.languageModel(key);
    console.log(`  ✓ ${key}: ${model ? 'Available' : 'Not found'}`);
  } catch (error) {
    console.log(`  ✗ ${key}: Error - ${error.message}`);
  }
});
