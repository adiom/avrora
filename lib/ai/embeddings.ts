/**
 * Сервис для генерации embeddings через LM Studio
 * Используется для векторного поиска в памяти Avrora
 */

export interface EmbeddingResult {
  embedding: number[];
  model: string;
  dimensions: number;
}

/**
 * Генерация embedding вектора для текста
 * @param text - текст для векторизации
 * @returns объект с embedding вектором, моделью и размерностью
 */
export async function generateEmbedding(
  text: string,
): Promise<EmbeddingResult> {
  const apiUrl =
    process.env.EMBEDDING_API_URL || 'http://192.168.199.11:1234/v1';
  const model = process.env.EMBEDDING_MODEL || 'nomic-ai/nomic-embed-text-v1.5';
  const dimensions = Number.parseInt(
    process.env.EMBEDDING_DIMENSIONS || '768',
    10,
  );
  const apiKey = process.env.EMBEDDING_API_KEY;

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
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

    if (!data.embedding) {
      throw new Error('Invalid response from embedding API');
    }

    return {
      embedding: data.embedding, // ollama возвращает embedding напрямую
      model,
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
 * @returns массив embedding результатов
 */
export async function generateEmbeddings(
  texts: string[],
): Promise<EmbeddingResult[]> {
  return Promise.all(texts.map((text) => generateEmbedding(text)));
}
