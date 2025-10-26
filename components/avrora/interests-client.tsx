'use client';

import { useState, useMemo } from 'react';
import type { AvroraInterest } from '@/lib/db/schema';
import { InterestsGraph } from './interests-graph';

interface InterestsClientProps {
  interests: AvroraInterest[];
  stats: {
    total: number;
    byCategory: Array<{
      category: string;
      count: number;
      avgInterest: number;
    }>;
    avgInterestLevel: number;
    topInterests: AvroraInterest[];
  };
}

const categoryLabels: Record<string, string> = {
  technology: '🔧 Технологии',
  science: '🔬 Наука',
  art: '🎨 Искусство',
  philosophy: '💭 Философия',
  psychology: '🧠 Психология',
  society: '👥 Общество',
  other: '🌐 Другое',
};

const categoryColors: Record<string, string> = {
  technology: 'bg-blue-100 text-blue-800 border-blue-300',
  science: 'bg-purple-100 text-purple-800 border-purple-300',
  art: 'bg-pink-100 text-pink-800 border-pink-300',
  philosophy: 'bg-indigo-100 text-indigo-800 border-indigo-300',
  psychology: 'bg-green-100 text-green-800 border-green-300',
  society: 'bg-orange-100 text-orange-800 border-orange-300',
  other: 'bg-gray-100 text-gray-800 border-gray-300',
};

export function InterestsClient({ interests, stats }: InterestsClientProps) {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<
    'interestLevel' | 'explorationCount' | 'recent'
  >('interestLevel');

  const filteredAndSortedInterests = useMemo(() => {
    const filtered = selectedCategory
      ? interests.filter((i) => i.category === selectedCategory)
      : interests;

    return filtered.sort((a, b) => {
      if (sortBy === 'interestLevel') {
        return b.interestLevel - a.interestLevel;
      } else if (sortBy === 'explorationCount') {
        return b.explorationCount - a.explorationCount;
      } else {
        const aTime = a.lastExploredAt?.getTime() || 0;
        const bTime = b.lastExploredAt?.getTime() || 0;
        return bTime - aTime;
      }
    });
  }, [interests, selectedCategory, sortBy]);

  return (
    <div className="space-y-6">
      {/* Граф интересов */}
      <InterestsGraph interests={interests} />

      {/* Статистика */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border bg-gradient-to-br from-purple-50 to-pink-50 p-4">
          <div className="text-2xl font-bold text-purple-600">
            {stats.total}
          </div>
          <div className="text-sm text-gray-600">Всего интересов</div>
        </div>

        <div className="rounded-lg border bg-gradient-to-br from-blue-50 to-cyan-50 p-4">
          <div className="text-2xl font-bold text-blue-600">
            {Number(stats.avgInterestLevel || 0).toFixed(1)}/10
          </div>
          <div className="text-sm text-gray-600">Средний уровень</div>
        </div>

        <div className="rounded-lg border bg-gradient-to-br from-green-50 to-emerald-50 p-4">
          <div className="text-2xl font-bold text-green-600">
            {stats.byCategory.length}
          </div>
          <div className="text-sm text-gray-600">Категорий</div>
        </div>

        <div className="rounded-lg border bg-gradient-to-br from-orange-50 to-yellow-50 p-4">
          <div className="text-2xl font-bold text-orange-600">
            {stats.topInterests[0]?.interestLevel || 0}/10
          </div>
          <div className="text-sm text-gray-600">Максимальный интерес</div>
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
            {stats.byCategory.map((cat) => (
              <button
                key={cat.category}
                type="button"
                onClick={() => setSelectedCategory(cat.category)}
                className={`rounded-lg border px-3 py-1 text-sm transition-colors ${
                  selectedCategory === cat.category
                    ? categoryColors[cat.category]
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                {categoryLabels[cat.category] || cat.category} ({cat.count})
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="interests-sort" className="mb-2 block text-sm font-medium text-gray-700">
            Сортировка
          </label>
          <select
            id="interests-sort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="rounded-lg border border-gray-300 px-3 py-1 text-sm"
          >
            <option value="interestLevel">По уровню интереса</option>
            <option value="explorationCount">По числу исследований</option>
            <option value="recent">По дате последнего изучения</option>
          </select>
        </div>
      </div>

      {/* Список интересов */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredAndSortedInterests.map((interest) => (
          <div
            key={interest.id}
            className="rounded-lg border bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
          >
            <div className="mb-2 flex items-start justify-between">
              <span
                className={`rounded px-2 py-1 text-xs font-medium ${categoryColors[interest.category]}`}
              >
                {categoryLabels[interest.category] || interest.category}
              </span>
              <div className="text-right">
                <div className="text-lg font-bold text-gray-900">
                  {interest.interestLevel}/10
                </div>
                <div className="text-xs text-gray-500">уровень</div>
              </div>
            </div>

            <h3 className="mb-2 text-lg font-semibold text-gray-900">
              {interest.topic}
            </h3>

            {interest.notes && (
              <p className="mb-3 text-sm text-gray-600">{interest.notes}</p>
            )}

            <div className="mb-3 flex flex-wrap gap-1">
              {interest.relatedTopics.slice(0, 3).map((tag, idx) => (
                <span
                  key={idx}
                  className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
                >
                  {tag}
                </span>
              ))}
              {interest.relatedTopics.length > 3 && (
                <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
                  +{interest.relatedTopics.length - 3}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-gray-500">
              <span>🔄 Исследований: {interest.explorationCount}</span>
              {interest.lastExploredAt && (
                <span>
                  Изучалось:{' '}
                  {new Date(interest.lastExploredAt).toLocaleDateString(
                    'ru-RU',
                    {
                      day: 'numeric',
                      month: 'short',
                    },
                  )}
                </span>
              )}
            </div>

            {/* Прогресс-бар уровня интереса */}
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                style={{ width: `${interest.interestLevel * 10}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {filteredAndSortedInterests.length === 0 && (
        <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center">
          <p className="text-gray-500">Нет интересов в выбранной категории</p>
        </div>
      )}
    </div>
  );
}
