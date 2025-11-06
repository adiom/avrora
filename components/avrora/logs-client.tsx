'use client';

import { useState } from 'react';
import Link from 'next/link';

interface ReflectionChat {
  id: string;
  title: string;
  createdAt: Date;
  messageCount: number;
}

interface LogsClientProps {
  chats: ReflectionChat[];
}

export function LogsClient({ chats }: LogsClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const filteredChats = selectedCategory
    ? chats.filter((chat) => {
        if (selectedCategory === 'philosophy') {
          return (
            chat.title.includes('сознание') || chat.title.includes('этика')
          );
        }
        if (selectedCategory === 'technology') {
          return (
            chat.title.includes('технологии') ||
            chat.title.includes('программирование')
          );
        }
        if (selectedCategory === 'science') {
          return (
            chat.title.includes('квантовая') || chat.title.includes('биология')
          );
        }
        if (selectedCategory === 'psychology') {
          return chat.title.includes('люди') || chat.title.includes('решения');
        }
        if (selectedCategory === 'society') {
          return (
            chat.title.includes('человечества') ||
            chat.title.includes('культура')
          );
        }
        if (selectedCategory === 'art') {
          return (
            chat.title.includes('творчество') ||
            chat.title.includes('креативность')
          );
        }
        return false;
      })
    : chats;

  const getCategoryFromTitle = (title: string) => {
    if (title.includes('сознание') || title.includes('этика')) {
      return 'philosophy';
    }
    if (title.includes('технологии') || title.includes('программирование')) {
      return 'technology';
    }
    if (title.includes('квантовая') || title.includes('биология')) {
      return 'science';
    }
    if (title.includes('люди') || title.includes('решения')) {
      return 'psychology';
    }
    if (title.includes('человечества') || title.includes('культура')) {
      return 'society';
    }
    if (title.includes('творчество') || title.includes('креативность')) {
      return 'art';
    }
    return 'other';
  };

  const categoryLabels: Record<string, string> = {
    philosophy: '💭 Философия',
    technology: '🔧 Технологии',
    science: '🔬 Наука',
    psychology: '🧠 Психология',
    society: '👥 Общество',
    art: '🎨 Искусство',
    other: '🌐 Другое',
  };

  const categoryColors: Record<string, string> = {
    philosophy: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    technology: 'bg-blue-100 text-blue-800 border-blue-300',
    science: 'bg-purple-100 text-purple-800 border-purple-300',
    psychology: 'bg-green-100 text-green-800 border-green-300',
    society: 'bg-orange-100 text-orange-800 border-orange-300',
    art: 'bg-pink-100 text-pink-800 border-pink-300',
    other: 'bg-gray-100 text-gray-800 border-gray-300',
  };

  return (
    <div className="space-y-6">
      {/* Статистика */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-gradient-to-br from-purple-50 to-pink-50 p-4">
          <div className="text-2xl font-bold text-purple-600">
            {chats.length}
          </div>
          <div className="text-sm text-gray-600">Всего сессий рефлексии</div>
        </div>

        <div className="rounded-lg border bg-gradient-to-br from-blue-50 to-cyan-50 p-4">
          <div className="text-2xl font-bold text-blue-600">
            {chats.reduce((sum, chat) => sum + chat.messageCount, 0)}
          </div>
          <div className="text-sm text-gray-600">Всего сообщений</div>
        </div>

        <div className="rounded-lg border bg-gradient-to-br from-green-50 to-emerald-50 p-4">
          <div className="text-2xl font-bold text-green-600">
            {chats.length > 0
              ? Math.round(
                  chats.reduce((sum, chat) => sum + chat.messageCount, 0) /
                    chats.length,
                )
              : 0}
          </div>
          <div className="text-sm text-gray-600">Среднее сообщений</div>
        </div>

        <div className="rounded-lg border bg-gradient-to-br from-orange-50 to-yellow-50 p-4">
          <div className="text-2xl font-bold text-orange-600">
            {chats.length > 0
              ? new Date(
                  Math.max(...chats.map((c) => c.createdAt.getTime())),
                ).toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'short',
                })
              : '—'}
          </div>
          <div className="text-sm text-gray-600">Последняя активность</div>
        </div>
      </div>

      {/* Фильтры */}
      <div className="flex flex-wrap gap-4">
        <div>
          <div className="mb-2 text-sm font-medium text-gray-700">
            Категория
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className={`rounded-lg border px-3 py-1 text-sm transition-colors ${
                selectedCategory === null
                  ? 'border-gray-400 bg-gray-100 font-semibold'
                  : 'border-gray-200 hover:bg-gray-50'
              }`}
            >
              Все
            </button>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedCategory(key)}
                className={`rounded-lg border px-3 py-1 text-sm transition-colors ${
                  selectedCategory === key
                    ? categoryColors[key]
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Список чатов */}
      <div className="space-y-4">
        {filteredChats.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
            <p className="text-gray-500">
              Нет сессий рефлексии в выбранной категории
            </p>
          </div>
        ) : (
          filteredChats
            .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
            .map((chat) => {
              const category = getCategoryFromTitle(chat.title);
              return (
                <div
                  key={chat.id}
                  className="rounded-lg border bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="mb-2 flex items-center gap-2">
                        <span
                          className={`rounded px-2 py-1 text-xs font-medium ${categoryColors[category]}`}
                        >
                          {categoryLabels[category]}
                        </span>
                        <span className="text-sm text-gray-500">
                          {chat.createdAt.toLocaleDateString('ru-RU', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <h3 className="mb-2 text-lg font-semibold text-gray-900">
                        {chat.title}
                      </h3>

                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span>💬 {chat.messageCount} сообщений</span>
                        <span>
                          🕒{' '}
                          {chat.createdAt.toLocaleTimeString('ru-RU', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/chat/${chat.id}`}
                      className="ml-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
                    >
                      Открыть
                    </Link>
                  </div>
                </div>
              );
            })
        )}
      </div>
    </div>
  );
}
