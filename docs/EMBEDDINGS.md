# Embeddings System - Avrora

## Что такое Embeddings?

**Embeddings** (эмбеддинги) — это векторное представление текста в многомерном пространстве.

Проще говоря:
- Текст превращается в массив чисел (вектор)
- Семантически похожие тексты получают похожие векторы
- Можно искать похожие тексты через математическое расстояние между векторами

## Как это работает?

```
Текст: "Аврора - это AI система"
        ↓ (embedding model)
Вектор: [0.123, -0.456, 0.789, ..., 0.234]  // 768 чисел
```

## Критически важно! ⚠️

**Все embeddings в проекте ДОЛЖНЫ использовать одну модель и одну размерность!**

Нельзя сравнивать:
- ❌ Вектор 768 размерности с вектором 1536 размерности
- ❌ Вектор от модели A с вектором от модели B

## Наша конфигурация

### Централизованная система через EMBEDDING_REGISTRY

Файл: [lib/ai/models.ts](lib/ai/models.ts)

```typescript
export const EMBEDDING_REGISTRY: Record<EmbeddingModelKey, EmbeddingModelConfig> = {
  'embedding-model': {
    key: 'embedding-model',
    providerId: 'nomic-ai/nomic-embed-text-v1.5',
    provider: 'custom',
    apiUrl: process.env.EMBEDDING_API_URL || 'http://192.168.199.11:1234/v1',
    name: 'Nomic Embed Text v1.5',
    description: 'Локальная embedding модель для семантического поиска (768 dimensions)',
    dimensions: 768,
    maxInputTokens: 8192,
  },
  'openai-embedding': {
    key: 'openai-embedding',
    providerId: 'text-embedding-3-small',
    provider: 'openai',
    apiUrl: 'https://api.openai.com/v1',
    name: 'OpenAI Text Embedding 3 Small',
    description: 'OpenAI embedding модель (1536 dimensions)',
    dimensions: 1536,
    maxInputTokens: 8191,
  },
};

export const DEFAULT_EMBEDDING_MODEL: EmbeddingModelKey = 'embedding-model';
```

Файл: [lib/ai/embeddings.ts](lib/ai/embeddings.ts)

```typescript
export async function generateEmbedding(
  text: string,
  modelKey: EmbeddingModelKey = DEFAULT_EMBEDDING_MODEL,
): Promise<EmbeddingResult> {
  // Единая точка для генерации embeddings
  const config = EMBEDDING_REGISTRY[modelKey];
  const model = config.providerId;
  const dimensions = config.dimensions;
  // ...
}
```

### Environment Variables

```bash
# .env
EMBEDDING_API_URL=http://192.168.199.11:1234/v1  # LM Studio / Ollama (используется EMBEDDING_REGISTRY)
EMBEDDING_API_KEY=                                # API ключ (опционально)
```

**Важно:** Конфигурация модели и размерности теперь управляется через `EMBEDDING_REGISTRY` в [lib/ai/models.ts](lib/ai/models.ts), а не через .env переменные.

## Где используются embeddings?

### 1. Память Avrora (AvroraMemory)

```typescript
// Сохранение памяти с embedding
import { generateEmbedding } from '@/lib/ai/embeddings';

const { embedding } = await generateEmbedding(memoryText);

await db.insert(avroraMemory).values({
  content: memoryText,
  embedding,  // 768-мерный вектор
  // ...
});
```

### 2. Семантический поиск

```typescript
// Поиск похожих воспоминаний
const { embedding: queryEmbedding } = await generateEmbedding(query);

const similar = await db
  .select()
  .from(avroraMemory)
  .orderBy(sql`${avroraMemory.embedding} <=> ${queryEmbedding}`)
  .limit(5);
```

### 3. Индексация кодовой базы

```typescript
// scripts/avrora-index-codebase-v2.ts
import { generateEmbedding } from '@/lib/ai/embeddings';

const { embedding } = await generateEmbedding(codeSnippet);
// Сохраняется в AvroraMemory с той же размерностью
```

## Модели для embeddings

### Nomic Embed (текущая)

```
Модель: nomic-ai/nomic-embed-text-v1.5
Размерность: 768
Преимущества:
  ✅ Бесплатная
  ✅ Работает локально (LM Studio / Ollama)
  ✅ Хорошее качество для русского языка
  ✅ Быстрая
```

### Альтернативы

Если захочешь сменить модель:

**OpenAI:**
```typescript
model: 'text-embedding-3-small'  // 1536 dimensions
model: 'text-embedding-3-large'  // 3072 dimensions
```

**Ollama:**
```typescript
model: 'nomic-embed-text'        // 768 dimensions
model: 'mxbai-embed-large'       // 1024 dimensions
```

⚠️ **При смене модели нужно:**
1. Обновить `EMBEDDING_DIMENSIONS` в .env
2. Пересоздать все существующие embeddings (они станут несовместимы!)
3. Или хранить старые и новые отдельно

## Лучшие практики

### ✅ Правильно

```typescript
// Используй централизованную функцию из lib/ai/embeddings.ts
import { generateEmbedding } from '@/lib/ai/embeddings';

// С дефолтной моделью (nomic-embed-text-v1.5, 768 dimensions)
const { embedding } = await generateEmbedding(text);

// Или явно указать модель
const { embedding } = await generateEmbedding(text, 'embedding-model');

// Для OpenAI (если нужно)
const { embedding } = await generateEmbedding(text, 'openai-embedding'); // 1536 dimensions
```

### ❌ Неправильно

```typescript
// НЕ создавай embeddings напрямую через другие SDK
import { embed } from 'ai';
import { openai } from '@ai-sdk/openai';

const { embedding } = await embed({
  model: openai.embedding('text-embedding-3-small'), // ❌ Другая модель!
  value: text,
});
```

## Chunking стратегии

### Для кода (новая версия v2)

```typescript
// Разбиваем на смысловые блоки
extractCodeChunks(content, filePath) {
  // 1 chunk = 1 function/class/interface
  // Не весь файл целиком!
}
```

**Преимущества:**
- Точный поиск конкретных функций
- Меньше шума в результатах
- Лучшее качество семантического поиска

### Для текста

- Чанки по 200-500 токенов
- Overlap 50-100 токенов между чанками
- Сохранять контекст (откуда чанк)

## Математика поиска

### Cosine Distance

```sql
-- PostgreSQL с pgvector
ORDER BY embedding <=> query_embedding  -- cosine distance
```

Возвращает: 0 (идентичные) ... 2 (противоположные)

### Cosine Similarity

```typescript
const similarity = 1 - cosineDistance;  // 0 ... 1
```

Чем ближе к 1, тем больше похожи.

## Производительность

### Индексы в PostgreSQL

```sql
-- Создать HNSW индекс для быстрого поиска
CREATE INDEX ON "AvroraMemory"
USING hnsw (embedding vector_cosine_ops);
```

### Кеширование

Embeddings дорогие в генерации, поэтому:
- Генерируем один раз при сохранении
- Храним в БД
- Переиспользуем для поиска

## Debugging

### Проверить размерность

```sql
SELECT
  id,
  array_length(embedding, 1) as dimensions
FROM "AvroraMemory"
LIMIT 1;
```

Должно быть: 768 (для nomic-embed)

### Тестовый поиск

```typescript
const { embedding } = await generateEmbedding('тест');
console.log('Dimensions:', embedding.length);  // 768
console.log('First 5 values:', embedding.slice(0, 5));
```

## Полезные ссылки

- [Nomic Embed documentation](https://docs.nomic.ai/reference/endpoints/nomic-embed-text)
- [pgvector для PostgreSQL](https://github.com/pgvector/pgvector)
- [LM Studio API docs](https://lmstudio.ai/docs/api)

## Резюме

✅ **Используй:** `lib/ai/embeddings.ts::generateEmbedding()`
✅ **Конфигурация:** `EMBEDDING_REGISTRY` в `lib/ai/models.ts`
✅ **Дефолтная модель:** nomic-ai/nomic-embed-text-v1.5 (768 dimensions)
✅ **Для всего:** память, код, любой текст

⚠️ **Не смешивай** embeddings разных моделей!
⚠️ **Модель меняется** только через `EMBEDDING_REGISTRY`, не через .env
