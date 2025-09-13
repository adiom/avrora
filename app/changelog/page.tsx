import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Changelog - Canfly Avrora',
  description: 'История изменений Canfly Avrora',
};

interface ChangelogEntry {
  version: string;
  date: string;
  changes: {
    type: 'added' | 'changed' | 'deprecated' | 'removed' | 'fixed' | 'security';
    description: string;
  }[];
}

const changelog: ChangelogEntry[] = [
  {
    version: '3.0.19',
    date: '2025-01-03',
    changes: [
      {
        type: 'added',
        description: 'Поддержка React 19 RC с улучшенной производительностью',
      },
      {
        type: 'added',
        description:
          'Интеграция с OpenRouter для доступа к множеству AI моделей',
      },
      {
        type: 'added',
        description: 'MCP Deep Research инструмент для глубокого исследования',
      },
      {
        type: 'fixed',
        description:
          'Улучшена стабильность выполнения Python кода в артефактах',
      },
      {
        type: 'changed',
        description: 'Обновлен AI SDK до версии 4.3.13',
      },
    ],
  },
  {
    version: '3.0.15',
    date: '2024-12-15',
    changes: [
      {
        type: 'added',
        description: 'Система предложений улучшений для текстовых документов',
      },
      {
        type: 'added',
        description: 'Поддержка Gemini 2.0 Flash Lite для быстрых операций',
      },
      {
        type: 'added',
        description: 'Инструмент получения погоды с геолокацией',
      },
      {
        type: 'changed',
        description: 'Улучшен интерфейс редактора таблиц с новыми функциями',
      },
    ],
  },
  {
    version: '3.0.10',
    date: '2024-11-20',
    changes: [
      {
        type: 'added',
        description: 'Поддержка артефактов: код, изображения, таблицы, текст',
      },
      {
        type: 'added',
        description: 'Выполнение Python кода с поддержкой matplotlib',
      },
      {
        type: 'added',
        description: 'Редактор изображений с версионированием',
      },
      {
        type: 'added',
        description: 'Spreadsheet редактор с экспортом в CSV',
      },
      {
        type: 'added',
        description: 'Продвинутый текстовый редактор с ProseMirror',
      },
    ],
  },
  {
    version: '3.0.0',
    date: '2024-10-01',
    changes: [
      {
        type: 'added',
        description: 'Полная переработка архитектуры на Next.js 15',
      },
      {
        type: 'added',
        description: 'Интеграция с AI SDK для работы с языковыми моделями',
      },
      {
        type: 'added',
        description: 'Система аутентификации с NextAuth.js',
      },
      {
        type: 'added',
        description: 'База данных PostgreSQL с Drizzle ORM',
      },
      {
        type: 'added',
        description: 'Поддержка гостевого режима',
      },
      {
        type: 'added',
        description: 'Система голосования за сообщения',
      },
      {
        type: 'added',
        description: 'История чатов с поиском',
      },
    ],
  },
  {
    version: '2.5.0',
    date: '2024-08-15',
    changes: [
      {
        type: 'added',
        description: 'Поддержка множественных AI провайдеров',
      },
      {
        type: 'added',
        description: 'Система ролей и разрешений',
      },
      {
        type: 'added',
        description: 'API для интеграции с внешними сервисами',
      },
      {
        type: 'changed',
        description: 'Улучшена производительность обработки сообщений',
      },
    ],
  },
  {
    version: '2.0.0',
    date: '2024-06-01',
    changes: [
      {
        type: 'added',
        description: 'Интерфейс на основе shadcn/ui компонентов',
      },
      {
        type: 'added',
        description: 'Темная и светлая темы',
      },
      {
        type: 'added',
        description: 'Адаптивный дизайн для мобильных устройств',
      },
      {
        type: 'added',
        description: 'Система уведомлений и toast сообщений',
      },
      {
        type: 'changed',
        description: 'Полностью переработанный UI/UX',
      },
    ],
  },
  {
    version: '1.5.0',
    date: '2024-04-15',
    changes: [
      {
        type: 'added',
        description: 'Поддержка загрузки файлов и изображений',
      },
      {
        type: 'added',
        description: 'Система сохранения и загрузки чатов',
      },
      {
        type: 'added',
        description: 'Экспорт чатов в различные форматы',
      },
      {
        type: 'fixed',
        description: 'Исправлены проблемы с длинными сообщениями',
      },
    ],
  },
  {
    version: '1.2.0',
    date: '2024-03-25',
    changes: [
      {
        type: 'added',
        description: 'Поддержка markdown форматирования',
      },
      {
        type: 'added',
        description: 'Синтаксис подсветка для кода',
      },
      {
        type: 'added',
        description: 'Система команд и горячих клавиш',
      },
      {
        type: 'changed',
        description: 'Улучшена обработка ошибок',
      },
    ],
  },
  {
    version: '1.0.0',
    date: '2024-03-20',
    changes: [
      {
        type: 'added',
        description: 'Начальная версия Canfly Avrora',
      },
      {
        type: 'added',
        description: 'Базовый AI чат интерфейс',
      },
      {
        type: 'added',
        description: 'Поддержка текстовых сообщений',
      },
      {
        type: 'added',
        description: 'Простая система аутентификации',
      },
    ],
  },
];

const getTypeEmoji = (type: ChangelogEntry['changes'][0]['type']) => {
  switch (type) {
    case 'added':
      return '✨';
    case 'changed':
      return '🔄';
    case 'deprecated':
      return '⚠️';
    case 'removed':
      return '🗑️';
    case 'fixed':
      return '🐛';
    case 'security':
      return '🔒';
    default:
      return '📝';
  }
};

const getTypeColor = (type: ChangelogEntry['changes'][0]['type']) => {
  switch (type) {
    case 'added':
      return 'text-green-500';
    case 'changed':
      return 'text-blue-500';
    case 'deprecated':
      return 'text-yellow-500';
    case 'removed':
      return 'text-red-500';
    case 'fixed':
      return 'text-purple-500';
    case 'security':
      return 'text-orange-500';
    default:
      return 'text-gray-500';
  }
};

export default function ChangelogPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-4xl font-bold mb-8">Changelog</h1>
      <div className="space-y-12">
        {changelog.map((entry) => (
          <div key={entry.version} className="border-b pb-8">
            <div className="flex items-center gap-4 mb-4">
              <h2 className="text-2xl font-semibold">v{entry.version}</h2>
              <span className="text-gray-500">{entry.date}</span>
            </div>
            <ul className="space-y-2">
              {entry.changes.map((change) => (
                <li
                  key={`${change.type}-${change.description}`}
                  className="flex items-start gap-2"
                >
                  <span className="text-xl">{getTypeEmoji(change.type)}</span>
                  <span className={getTypeColor(change.type)}>
                    {change.description}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
