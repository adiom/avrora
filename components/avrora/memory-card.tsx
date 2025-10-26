'use client';

import type { AvroraMemory } from '@/lib/db/schema';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Trash2 } from 'lucide-react';

interface MemoryCardProps {
  memory: AvroraMemory;
  onDelete?: (id: string) => void;
}

const categoryLabels: Record<string, string> = {
  insight: '💡 Инсайт',
  pattern: '🔄 Паттерн',
  knowledge: '📚 Знание',
  decision: '⚡ Решение',
  reflection: '🤔 Размышление',
};

const importanceColors = [
  'bg-gray-100',
  'bg-gray-200',
  'bg-blue-100',
  'bg-blue-200',
  'bg-purple-100',
  'bg-purple-200',
  'bg-pink-100',
  'bg-pink-200',
  'bg-red-100',
  'bg-red-200',
  'bg-red-300',
];

export function MemoryCard({ memory, onDelete }: MemoryCardProps) {
  const importanceColor =
    importanceColors[Math.min(memory.importance, 10)] || 'bg-gray-100';

  return (
    <div
      className={`rounded-lg border p-4 transition-all hover:shadow-md ${importanceColor}`}
    >
      <div className="mb-2 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">
            {categoryLabels[memory.category] || memory.category}
          </span>
          <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium">
            {memory.importance}/10
          </span>
        </div>
        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(memory.id)}
            className="text-gray-400 transition-colors hover:text-red-500"
            aria-label="Удалить"
          >
            <Trash2 size={16} />
          </button>
        )}
      </div>

      <p className="mb-3 text-sm leading-relaxed text-gray-900">
        {memory.content}
      </p>

      {memory.tags && memory.tags.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {memory.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white px-2 py-0.5 text-xs text-gray-600"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>
          {formatDistanceToNow(new Date(memory.createdAt), {
            addSuffix: true,
            locale: ru,
          })}
        </span>
        {memory.embeddingModel && (
          <span className="font-mono text-[10px]">{memory.embeddingModel}</span>
        )}
      </div>
    </div>
  );
}
