# EMBEDDING_REGISTRY Migration

## Что изменилось?

### До (старая версия)
Конфигурация embedding модели через .env переменные:

```bash
EMBEDDING_API_URL=http://192.168.199.11:1234/v1
EMBEDDING_MODEL=nomic-ai/nomic-embed-text-v1.5
EMBEDDING_DIMENSIONS=768
EMBEDDING_API_KEY=
```

```typescript
// lib/ai/embeddings.ts
export async function generateEmbedding(text: string): Promise<EmbeddingResult> {
  const model = process.env.EMBEDDING_MODEL || 'nomic-ai/nomic-embed-text-v1.5';
  const dimensions = Number.parseInt(process.env.EMBEDDING_DIMENSIONS || '768', 10);
  // ...
}
```

### После (новая версия)
Централизованная конфигурация через MODEL_REGISTRY:

```bash
# .env - только URL и ключ
EMBEDDING_API_URL=http://192.168.199.11:1234/v1
EMBEDDING_API_KEY=
```

```typescript
// lib/ai/models.ts
export const EMBEDDING_REGISTRY: Record<EmbeddingModelKey, EmbeddingModelConfig> = {
  'embedding-model': {
    key: 'embedding-model',
    providerId: 'nomic-ai/nomic-embed-text-v1.5',
    provider: 'custom',
    apiUrl: process.env.EMBEDDING_API_URL || 'http://192.168.199.11:1234/v1',
    dimensions: 768,
    maxInputTokens: 8192,
    // ...
  },
  'openai-embedding': {
    key: 'openai-embedding',
    providerId: 'text-embedding-3-small',
    provider: 'openai',
    dimensions: 1536,
    // ...
  },
};

export const DEFAULT_EMBEDDING_MODEL: EmbeddingModelKey = 'embedding-model';
```

```typescript
// lib/ai/embeddings.ts
export async function generateEmbedding(
  text: string,
  modelKey: EmbeddingModelKey = DEFAULT_EMBEDDING_MODEL,
): Promise<EmbeddingResult> {
  const config = EMBEDDING_REGISTRY[modelKey];
  const model = config.providerId;
  const dimensions = config.dimensions;
  // ...
}
```

## Преимущества

1. **Единый источник истины**: Все конфигурации моделей (и chat, и embedding) в одном месте - `lib/ai/models.ts`
2. **Типобезопасность**: TypeScript проверяет ключи моделей
3. **Множественные модели**: Легко добавлять и переключаться между embedding моделями
4. **Консистентность**: Тот же паттерн, что и для chat моделей
5. **Валидация**: Автоматическая проверка размерности вектора

## Breaking Changes

### Для кода

**До:**
```typescript
import { generateEmbedding } from '@/lib/ai/embeddings';
const { embedding } = await generateEmbedding(text);
```

**После:**
```typescript
import { generateEmbedding } from '@/lib/ai/embeddings';

// Дефолтная модель (backward compatible)
const { embedding } = await generateEmbedding(text);

// Или явно указать модель
const { embedding } = await generateEmbedding(text, 'embedding-model');

// Использовать OpenAI
const { embedding } = await generateEmbedding(text, 'openai-embedding');
```

**✅ Обратная совместимость сохранена** - старый код продолжит работать без изменений!

### Для .env

**Удалить** (больше не используются):
```bash
EMBEDDING_MODEL=nomic-ai/nomic-embed-text-v1.5  # ❌ Удалить
EMBEDDING_DIMENSIONS=768                          # ❌ Удалить
```

**Оставить**:
```bash
EMBEDDING_API_URL=http://192.168.199.11:1234/v1  # ✅ Остается
EMBEDDING_API_KEY=                                # ✅ Остается (опционально)
```

## Смена модели embedding

### До
Меняли в .env:
```bash
EMBEDDING_MODEL=text-embedding-3-small
EMBEDDING_DIMENSIONS=1536
```

### После
Меняете DEFAULT_EMBEDDING_MODEL в [lib/ai/models.ts](lib/ai/models.ts):
```typescript
export const DEFAULT_EMBEDDING_MODEL: EmbeddingModelKey = 'openai-embedding';
```

Или используете нужную модель явно в коде:
```typescript
const { embedding } = await generateEmbedding(text, 'openai-embedding');
```

## Добавление новой embedding модели

Добавьте в `EMBEDDING_REGISTRY`:

```typescript
export type EmbeddingModelKey = 'embedding-model' | 'openai-embedding' | 'my-new-model';

export const EMBEDDING_REGISTRY: Record<EmbeddingModelKey, EmbeddingModelConfig> = {
  // ... existing models
  'my-new-model': {
    key: 'my-new-model',
    providerId: 'my-provider/my-model',
    provider: 'custom',
    apiUrl: 'https://my-api.com/v1',
    name: 'My New Embedding Model',
    description: 'Description',
    dimensions: 1024,
    maxInputTokens: 4096,
  },
};
```

## Тестирование

Запустите тестовый скрипт:
```bash
pnpm avrora:test-embeddings
```

Ожидаемый вывод:
```
🧪 Testing EMBEDDING_REGISTRY System

📋 Registered Embedding Models:
  🔹 embedding-model: Nomic Embed Text v1.5 (768 dimensions)
  🔹 openai-embedding: OpenAI Text Embedding 3 Small (1536 dimensions)

✅ Default Embedding Model: embedding-model
✅ Embedding Registry System Test Complete!
```

## Миграция существующих embeddings

⚠️ **Важно**: При смене модели embeddings вам нужно:

1. **Полностью пересоздать все embeddings** (они несовместимы!)
2. Или хранить старые и новые отдельно
3. Или использовать разные таблицы для разных моделей

Пример миграции:
```bash
# 1. Очистить старые embeddings
psql -d your_db -c "DELETE FROM \"AvroraMemory\" WHERE embedding IS NOT NULL;"

# 2. Переиндексировать кодовую базу с новой моделью
pnpm avrora:index-codebase
```

## Файлы изменены

- ✏️ [lib/ai/models.ts](lib/ai/models.ts) - добавлены EmbeddingModelKey, EmbeddingModelConfig, EMBEDDING_REGISTRY
- ✏️ [lib/ai/embeddings.ts](lib/ai/embeddings.ts) - использует EMBEDDING_REGISTRY вместо .env
- ✏️ [docs/EMBEDDINGS.md](docs/EMBEDDINGS.md) - обновлена документация
- ➕ [scripts/test-embeddings-registry.ts](scripts/test-embeddings-registry.ts) - новый тестовый скрипт
- ✏️ [package.json](package.json) - добавлен скрипт `avrora:test-embeddings`

## См. также

- [EMBEDDINGS.md](EMBEDDINGS.md) - полная документация по системе embeddings
- [lib/ai/models.ts](lib/ai/models.ts) - MODEL_REGISTRY и EMBEDDING_REGISTRY
- [lib/ai/embeddings.ts](lib/ai/embeddings.ts) - функции генерации embeddings
