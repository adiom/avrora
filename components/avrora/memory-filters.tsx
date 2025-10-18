'use client';

import { type MemoryCategory } from '@/lib/db/queries';

interface MemoryFiltersProps {
  selectedCategory: MemoryCategory | 'all';
  onCategoryChange: (category: MemoryCategory | 'all') => void;
  orderBy: 'date' | 'importance';
  onOrderByChange: (orderBy: 'date' | 'importance') => void;
}

const categories: Array<{ value: MemoryCategory | 'all'; label: string }> = [
  { value: 'all', label: '🌟 Все' },
  { value: 'insight', label: '💡 Инсайты' },
  { value: 'pattern', label: '🔄 Паттерны' },
  { value: 'knowledge', label: '📚 Знания' },
  { value: 'decision', label: '⚡ Решения' },
  { value: 'reflection', label: '🤔 Размышления' },
];

export function MemoryFilters({
  selectedCategory,
  onCategoryChange,
  orderBy,
  onOrderByChange,
}: MemoryFiltersProps) {
  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-white p-4">
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">
          Категория
        </label>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => onCategoryChange(cat.value)}
              className={`rounded-full px-3 py-1.5 text-sm transition-colors ${
                selectedCategory === cat.value
                  ? 'bg-purple-500 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">
          Сортировка
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onOrderByChange('date')}
            className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
              orderBy === 'date'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            По дате
          </button>
          <button
            type="button"
            onClick={() => onOrderByChange('importance')}
            className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
              orderBy === 'importance'
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            По важности
          </button>
        </div>
      </div>
    </div>
  );
}
