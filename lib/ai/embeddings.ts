/**
 * Сервис для генерации embeddings
 * Используется для векторного поиска в памяти Avrora
 * Конфигурация моделей управляется через EMBEDDING_REGISTRY
 */

import {
  EMBEDDING_REGISTRY,
  DEFAULT_EMBEDDING_MODEL,
  type EmbeddingModelKey,
} from './models';

export interface EmbeddingResult {
  embedding: number[];
  model: string;
  dimensions: number;
}

/**
 * Генерация embedding вектора для текста
 * Использует EMBEDDING_REGISTRY для конфигурации модели
 *
 * @param text - текст для векторизации
 * @param modelKey - ключ модели из EMBEDDING_REGISTRY (по умолчанию DEFAULT_EMBEDDING_MODEL)
 * @returns объект с embedding вектором, моделью и размерностью
 */
export async function generateEmbedding(
  text: string,
  modelKey: EmbeddingModelKey = DEFAULT_EMBEDDING_MODEL,
): Promise<EmbeddingResult> {
  const config = EMBEDDING_REGISTRY[modelKey];

  if (!config) {
    throw new Error(
      `Embedding model "${modelKey}" not found in EMBEDDING_REGISTRY`,
    );
  }

  const apiUrl = config.apiUrl;
  const model = config.providerId;
  const dimensions = config.dimensions;
  const apiKey = process.env.EMBEDDING_API_KEY;

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const response = await fetch(`${apiUrl}/api/embeddings`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        prompt: text, // ollama использует "prompt" вместо "input"
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Embedding API error: ${response.statusText} - ${errorText}`,
      );
    }

    const data = await response.json();

    if (!(data.embedding && Array.isArray(data.embedding))) {
      throw new Error(
        'Invalid response from embedding API: missing or invalid embedding array',
      );
    }

    // Validate dimensions
    if (data.embedding.length !== dimensions) {
      throw new Error(
        `Embedding dimension mismatch: expected ${dimensions}, got ${data.embedding.length}`,
      );
    }

    return {
      embedding: data.embedding,
      model: config.name,
      dimensions,
    };
  } catch (error) {
    console.error('❌ Error generating embedding:', error);
    throw error;
  }
}

/**
 * Генерация embeddings для нескольких текстов одновременно
 * @param texts - массив текстов
 * @param modelKey - ключ модели из EMBEDDING_REGISTRY (по умолчанию DEFAULT_EMBEDDING_MODEL)
 * @returns массив embedding результатов
 */
export async function generateEmbeddings(
  texts: string[],
  modelKey: EmbeddingModelKey = DEFAULT_EMBEDDING_MODEL,
): Promise<EmbeddingResult[]> {
  return Promise.all(texts.map((text) => generateEmbedding(text, modelKey)));
}
