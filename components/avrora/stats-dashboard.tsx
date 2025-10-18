'use client';

import type { MemoryStats } from '@/lib/db/queries';

interface StatsDashboardProps {
  stats: MemoryStats;
}

const categoryLabels: Record<string, string> = {
  insight: '💡 Инсайты',
  pattern: '🔄 Паттерны',
  knowledge: '📚 Знания',
  decision: '⚡ Решения',
  reflection: '🤔 Размышления',
};

export function StatsDashboard({ stats }: StatsDashboardProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* Общая статистика */}
      <div className="rounded-lg border bg-gradient-to-br from-purple-50 to-pink-50 p-4">
        <div className="text-2xl font-bold text-purple-600">
          {stats?.total || 0}
        </div>
        <div className="text-sm text-gray-600">Всего воспоминаний</div>
      </div>

      <div className="rounded-lg border bg-gradient-to-br from-blue-50 to-cyan-50 p-4">
        <div className="text-2xl font-bold text-blue-600">
          {Number(stats?.avgImportance || 0).toFixed(1)}
        </div>
        <div className="text-sm text-gray-600">Средняя важность</div>
      </div>

      <div className="rounded-lg border bg-gradient-to-br from-green-50 to-emerald-50 p-4">
        <div className="text-2xl font-bold text-green-600">
          {stats?.uniqueTags?.length || 0}
        </div>
        <div className="text-sm text-gray-600">Уникальных тегов</div>
      </div>

      <div className="rounded-lg border bg-gradient-to-br from-orange-50 to-yellow-50 p-4">
        <div className="text-2xl font-bold text-orange-600">
          {stats?.totalTags || 0}
        </div>
        <div className="text-sm text-gray-600">Всего тегов</div>
      </div>

      {/* По категориям */}
      {stats?.byCategory && (
        <div className="col-span-full rounded-lg border bg-white p-4">
          <h3 className="mb-3 font-semibold text-gray-800">По категориям</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {Object.entries(stats.byCategory).map(([category, count]) => (
              <div
                key={category}
                className="flex items-center justify-between rounded-lg bg-gray-50 p-3"
              >
                <span className="text-sm">
                  {categoryLabels[category] || category}
                </span>
                <span className="font-semibold text-gray-900">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
