'use client';

import { Brain, Calendar, Tag } from 'lucide-react';
import { Response } from './ai-elements/response';

export function MemorySaveResult({ output }: { output: string }) {
  // Парсим строку результата
  const idMatch = output.match(/ID: ([a-f0-9-]+)/);
  const categoryMatch = output.match(/Категория: (\w+)/);
  const importanceMatch = output.match(/Важность: (\d+)\/10/);
  const tagsMatch = output.match(/Теги: (.+?)(\n|$)/);

  return (
    <div className="space-y-3 p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
      <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
        <Brain className="w-4 h-4" />
        <span className="font-semibold">Воспоминание сохранено</span>
      </div>

      <div className="space-y-2 text-sm">
        {categoryMatch && (
          <div className="flex items-center gap-2">
            <Tag className="w-3 h-3 text-gray-500" />
            <span className="text-gray-600 dark:text-gray-400">
              Категория: <strong>{categoryMatch[1]}</strong>
            </span>
          </div>
        )}
        {importanceMatch && (
          <div className="text-gray-600 dark:text-gray-400">
            Важность: <strong>{importanceMatch[1]}/10</strong>
          </div>
        )}
        {tagsMatch && tagsMatch[1] !== 'без тегов' && (
          <div className="text-gray-600 dark:text-gray-400">
            Теги: <strong>{tagsMatch[1]}</strong>
          </div>
        )}
      </div>
    </div>
  );
}

export function MemorySearchResult({ output }: { output: string }) {
  // Если ничего не найдено
  if (output.includes('Не нашла ничего похожего')) {
    return (
      <div className="p-3 bg-gray-50 dark:bg-gray-900/50 rounded-lg border border-gray-200 dark:border-gray-700">
        <p className="text-gray-600 dark:text-gray-400 text-sm">{output}</p>
      </div>
    );
  }

  // Парсим результаты поиска
  const countMatch = output.match(/Нашла (\d+) похожих воспоминаний/);
  const memories = output.split(/\d+\.\s+\[/).slice(1);

  return (
    <div className="space-y-3">
      {countMatch && (
        <div className="flex items-center gap-2 text-sm font-semibold text-blue-700 dark:text-blue-300">
          <Brain className="w-4 h-4" />
          Найдено: {countMatch[1]} воспоминаний
        </div>
      )}

      <div className="space-y-3">
        {memories.map((memory, idx) => {
          const categoryMatch = memory.match(/^(\w+)\]/);
          const importanceMatch = memory.match(/Важность: (\d+)\/10/);
          const similarityMatch = memory.match(/Схожесть: (\d+)%/);
          const tagsMatch = memory.match(/Теги: (.+?)(\n|$)/);
          const dateMatch = memory.match(/Дата: (.+?)(\n|---)/);

          // Извлекаем сам контент (между первой строкой и тегами/датой)
          const lines = memory.split('\n');
          const content = lines.slice(1, -3).join('\n').trim();

          return (
            <div
              key={`memory-${idx}-${categoryMatch?.[1] || 'unknown'}-${similarityMatch?.[1] || '0'}`}
              className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  {categoryMatch && (
                    <span className="px-2 py-0.5 bg-blue-100 dark:bg-blue-900/50 rounded text-xs font-medium">
                      {categoryMatch[1]}
                    </span>
                  )}
                  {importanceMatch && (
                    <span className="text-xs text-gray-600 dark:text-gray-400">
                      Важность: {importanceMatch[1]}/10
                    </span>
                  )}
                </div>
                {similarityMatch && (
                  <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                    {similarityMatch[1]}%
                  </span>
                )}
              </div>

              <Response>
                <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                  {content}
                </p>
              </Response>

              <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
                {tagsMatch && (
                  <div className="flex items-center gap-1">
                    <Tag className="w-3 h-3" />
                    <span>{tagsMatch[1]}</span>
                  </div>
                )}
                {dateMatch && (
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{dateMatch[1]}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
