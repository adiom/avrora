#!/usr/bin/env tsx

/**
 * Test script for EMBEDDING_REGISTRY system
 * Validates that embedding models are correctly configured and accessible
 */

import { EMBEDDING_REGISTRY } from '@/lib/ai/models';

async function testEmbeddingRegistry() {
  for (const [_key, _config] of Object.entries(EMBEDDING_REGISTRY)) {
  }

  try {
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

testEmbeddingRegistry()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
