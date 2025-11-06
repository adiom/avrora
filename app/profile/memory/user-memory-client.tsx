'use client';

import { useState } from 'react';
import type { AvroraMemory } from '@/lib/db/schema';
import type { MemoryStats } from '@/lib/db/queries';

interface UserMemoryClientProps {
  initialMemories: AvroraMemory[];
  initialStats: MemoryStats;
  userId: string;
}

export function UserMemoryClient({
  initialMemories,
  initialStats,
  userId,
}: UserMemoryClientProps) {
  const [memories, setMemories] = useState(initialMemories);
  const [stats, setStats] = useState(initialStats);
  const [loading, setLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [orderBy, setOrderBy] = useState<'date' | 'importance'>('date');

  const categories = [
    { key: 'all', label: '🌟 Все', icon: '🌟' },
    { key: 'insight', label: '💡 Инсайты', icon: '💡' },
    { key: 'pattern', label: '🔄 Паттерны', icon: '🔄' },
    { key: 'knowledge', label: '📚 Знания', icon: '📚' },
    { key: 'decision', label: '⚡ Решения', icon: '⚡' },
    { key: 'reflection', label: '🤔 Размышления', icon: '🤔' },
  ];

  const filteredMemories = memories.filter(
    (memory) =>
      selectedCategory === 'all' || memory.category === selectedCategory,
  );

  const handleDelete = async (memoryId: string) => {
    if (!confirm('Удалить это воспоминание?')) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/avrora/memory?id=${memoryId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setMemories(memories.filter((m) => m.id !== memoryId));
        // Обновляем статистику
        const newStats = await fetch('/api/avrora/memory?action=stats').then(
          (r) => r.json(),
        );
        setStats(newStats);
      } else {
        alert('Ошибка при удалении воспоминания');
      }
    } catch (error) {
      console.error('Error deleting memory:', error);
      alert('Ошибка при удалении воспоминания');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Статистика */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-lg border bg-gradient-to-br from-blue-50 to-cyan-50 p-4">
          <div className="text-2xl font-bold text-blue-600">
            {stats.total || 0}
          </div>
          <div className="text-sm text-gray-600">Всего воспоминаний</div>
        </div>

        <div className="rounded-lg border bg-gradient-to-br from-green-50 to-emerald-50 p-4">
          <div className="text-2xl font-bold text-green-600">
            {Number(stats.avgImportance || 0).toFixed(1)}
          </div>
          <div className="text-sm text-gray-600">Средняя важность</div>
        </div>

        <div className="rounded-lg border bg-gradient-to-br from-purple-50 to-pink-50 p-4">
          <div className="text-2xl font-bold text-purple-600">
            {stats.uniqueTags?.length || 0}
          </div>
          <div className="text-sm text-gray-600">Уникальных тегов</div>
        </div>

        <div className="rounded-lg border bg-gradient-to-br from-orange-50 to-red-50 p-4">
          <div className="text-2xl font-bold text-orange-600">
            {stats.totalTags || 0}
          </div>
          <div className="text-sm text-gray-600">Всего тегов</div>
        </div>
      </div>

      {/* Фильтры */}
      <div className="flex flex-wrap gap-4 items-center">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700">Категория:</span>
          <div className="flex gap-1">
            {categories.map((category) => (
              <button
                key={category.key}
                type="button"
                onClick={() => setSelectedCategory(category.key)}
                className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                  selectedCategory === category.key
                    ? 'bg-blue-100 text-blue-700 border border-blue-200'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {category.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700">Сортировка:</span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setOrderBy('date')}
              className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                orderBy === 'date'
                  ? 'bg-blue-100 text-blue-700 border border-blue-200'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              По дате
            </button>
            <button
              type="button"
              onClick={() => setOrderBy('importance')}
              className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                orderBy === 'importance'
                  ? 'bg-blue-100 text-blue-700 border border-blue-200'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              По важности
            </button>
          </div>
        </div>
      </div>

      {/* Список воспоминаний */}
      <div className="space-y-4">
        {filteredMemories.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-6xl mb-4">🤔</div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Пока нет воспоминаний
            </h3>
            <p className="text-gray-600">
              Avrora пока ничего не знает о вас. Начните общение, чтобы она
              могла запоминать важную информацию.
            </p>
          </div>
        ) : (
          filteredMemories.map((memory) => (
            <div
              key={memory.id}
              className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">
                    {categories.find((c) => c.key === memory.category)?.icon ||
                      '📝'}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-500 capitalize">
                        {memory.category}
                      </span>
                      <span className="text-sm text-gray-400">•</span>
                      <span className="text-sm font-medium text-blue-600">
                        {memory.importance}/10
                      </span>
                    </div>
                    <div className="text-xs text-gray-400">
                      {new Date(memory.createdAt).toLocaleDateString('ru-RU', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(memory.id)}
                  disabled={loading}
                  className="text-gray-400 hover:text-red-500 transition-colors p-1"
                  title="Удалить воспоминание"
                >
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </button>
              </div>

              <div className="mb-3">
                <p className="text-gray-900 leading-relaxed">
                  {memory.content}
                </p>
              </div>

              {memory.tags && memory.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-3">
                  {memory.tags.map((tag, _index) => (
                    <span
                      key={tag}
                      className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {memory.context && Object.keys(memory.context).length > 0 && (
                <div className="text-xs text-gray-500">
                  <details>
                    <summary className="cursor-pointer hover:text-gray-700">
                      Контекст
                    </summary>
                    <pre className="mt-2 p-2 bg-gray-50 rounded text-xs overflow-x-auto">
                      {JSON.stringify(memory.context, null, 2)}
                    </pre>
                  </details>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
