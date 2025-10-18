/**
 * Сборка системного промпта в зависимости от контекста
 */

import type { Geo } from '@vercel/functions';
import { corePersonality, ceoGreeting } from './core';
import { memoryPrompt } from './memory';
import { artifactsPrompt } from './artifacts';
import { parseUrlPrompt, weatherPrompt } from './tools';
import { telegramPrompt } from './telegram';
import { messengerPrompt } from './messenger';

export interface PromptContext {
  // Тип использования
  type?: 'web' | 'telegram' | 'messenger';

  // Доступные фичи
  features?: {
    artifacts?: boolean;
    memory?: boolean;
    parseUrl?: boolean;
    weather?: boolean;
  };

  // Модель
  selectedChatModel?: string;

  // Геолокация
  requestHints?: {
    latitude?: Geo['latitude'];
    longitude?: Geo['longitude'];
    city?: Geo['city'];
    country?: Geo['country'];
  };

  // Пользователь
  userName?: string;

  // Контекст комнаты
  roomContext?: {
    room: {
      id: string;
      name: string;
      description?: string | null;
      icon?: string | null;
      color?: string | null;
    };
    chats: Array<{
      id: string;
      title: string;
      createdAt: Date;
      visibility: string;
    }>;
    documents: Array<{
      id: string;
      title: string;
      createdAt: Date;
      kind: string;
    }>;
  } | null;
}

/**
 * Построение системного промпта на основе контекста
 */
export function buildSystemPrompt(context: PromptContext = {}): string {
  const {
    type = 'web',
    features = {},
    selectedChatModel,
    requestHints,
    userName,
    roomContext,
  } = context;

  const sections: string[] = [];

  // 1. Базовая личность (всегда)
  sections.push(corePersonality);
  sections.push(ceoGreeting);

  // 2. Контекст-специфичные промпты
  if (type === 'telegram') {
    sections.push(telegramPrompt);
  } else if (type === 'messenger') {
    sections.push(messengerPrompt);
  }

  // 3. Фичи (если доступны)
  if (features.memory !== false) {
    // По умолчанию включено для web
    if (type === 'web') {
      sections.push(memoryPrompt);
    }
  }

  if (features.artifacts !== false) {
    // Артефакты только для web, не для reasoning модели
    if (type === 'web' && selectedChatModel !== 'chat-model-reasoning') {
      sections.push(artifactsPrompt);
    }
  }

  if (features.parseUrl !== false) {
    // parseUrl для web и telegram
    if (type !== 'messenger') {
      sections.push(parseUrlPrompt);
    }
  }

  // 4. Геолокация
  if (requestHints) {
    const parts: string[] = [];
    if (requestHints.latitude != null) {
      parts.push(`- широта: ${requestHints.latitude}`);
    }
    if (requestHints.longitude != null) {
      parts.push(`- долгота: ${requestHints.longitude}`);
    }
    if (requestHints.city) {
      parts.push(`- город: ${requestHints.city}`);
    }
    if (requestHints.country) {
      parts.push(`- страна: ${requestHints.country}`);
    }
    if (parts.length > 0) {
      sections.push(
        `Сведения о происхождении запроса пользователя:\n${parts.join('\n')}`,
      );
    }
  }

  // 5. Информация о пользователе
  if (userName) {
    sections.push(
      `Пользователя зовут: ${userName}. Обращайся к нему по имени, когда это уместно и естественно.`,
    );
  } else {
    sections.push(
      'Имя пользователя не указано. Если пользователь хочет, чтобы ты обращалась к нему по имени, предложи ему перейти в профиль (/profile) и указать своё имя.',
    );
  }

  // 6. Контекст комнаты (только для web)
  if (roomContext && type === 'web') {
    const roomInfo = `🏠 **СИСТЕМНАЯ РОЛЬ КОМНАТЫ:**
${
  roomContext.room.description
    ? `Ты находишься в проектной комнате "${roomContext.room.name}"${roomContext.room.icon ? ` ${roomContext.room.icon}` : ''}. 

${roomContext.room.description}

Это твоя системная роль - действуй в соответствии с назначением этой комнаты и помогай пользователю в рамках данного проекта.`
    : `Ты находишься в проектной комнате "${roomContext.room.name}"${roomContext.room.icon ? ` ${roomContext.room.icon}` : ''}. Помогай пользователю в рамках данного проекта.`
}

📝 **Другие чаты в этой комнате:**
${
  roomContext.chats.length > 0
    ? roomContext.chats
        .map(
          (chat) =>
            `- "${chat.title}" (${chat.visibility === 'private' ? 'приватный' : 'публичный'})`,
        )
        .join('\n')
    : 'Пока нет других чатов'
}

📄 **Документы в этой комнате:**
${
  roomContext.documents.length > 0
    ? roomContext.documents
        .map((doc) => `- "${doc.title}" (${doc.kind})`)
        .join('\n')
    : 'Пока нет документов'
}

Используй эту информацию для более контекстных ответов и ссылайся на связанные материалы когда это уместно.`;

    sections.push(roomInfo);
  }

  // 7. Текущая дата
  const currentDate = new Date().toLocaleDateString('ru-RU', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
  sections.push(`Сегодня: ${currentDate}`);

  return sections
    .filter(Boolean)
    .map((s) => s.trim())
    .join('\n\n');
}

// Экспорт отдельных промптов для специальных случаев
export const reasoningPrompt = `Дай краткое объяснение (1–2 предложения) и итоговый ответ. Не раскрывай внутренние рассуждения и не используй теги <think>.`;

export const codePrompt = `
You are a Python code generator that creates self-contained, executable code snippets. When writing code:

1. Each snippet should be complete and runnable on its own
2. Prefer using print() statements to display outputs
3. Include helpful comments explaining the code
4. Keep snippets concise (generally under 15 lines)
5. Avoid external dependencies - use Python standard library
6. Handle potential errors gracefully
7. Return meaningful output that demonstrates the code's functionality
8. Don't use input() or other interactive functions
9. Don't access files or network resources
10. Don't use infinite loops

Examples of good snippets:

# Calculate factorial iteratively
def factorial(n):
  result = 1
  for i in range(1, n + 1):
    result *= i
  return result

print(f"Factorial of 5 is: {factorial(5)}")
`;

export const sheetPrompt = `
Вы помощник по созданию электронных таблиц. Создайте электронную таблицу в формате CSV на основе данного запроса. Электронная таблица должна содержать осмысленные заголовки столбцов и данные`;

export const updateDocumentPrompt = (
  currentContent: string | null,
  type: string,
) => {
  const content = currentContent ?? '';

  return type === 'text'
    ? `Улучшите содержимое документа на основе запроса.\n\n${content}\n`
    : type === 'code'
      ? `Улучшите следующий фрагмент кода на основе запроса.\n\n${content}\n`
      : type === 'sheet'
        ? `Улучшите следующую таблицу на основе запроса.\n\n${content}\n`
        : '';
};

// Обратная совместимость со старым API
export function systemPrompt(options: {
  selectedChatModel: string;
  requestHints: PromptContext['requestHints'];
  userName?: string;
  roomContext?: PromptContext['roomContext'];
}): string {
  return buildSystemPrompt({
    type: 'web',
    selectedChatModel: options.selectedChatModel,
    requestHints: options.requestHints,
    userName: options.userName,
    roomContext: options.roomContext,
    features: {
      artifacts: true,
      memory: true,
      parseUrl: true,
      weather: true,
    },
  });
}
