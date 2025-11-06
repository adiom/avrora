'use client';

import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type { AvroraReflectionSession } from '@/lib/db/schema';
import Link from 'next/link';

interface ReflectionTimelineProps {
  reflections: (typeof AvroraReflectionSession.$inferSelect)[];
}

const triggerTypeColors: Record<string, string> = {
  scheduled: '#3B82F6',
  event_driven: '#8B5CF6',
  interest_driven: '#EC4899',
  manual: '#10B981',
};

const triggerTypeLabels: Record<string, string> = {
  scheduled: 'Запланированные',
  event_driven: 'По событиям',
  interest_driven: 'По интересам',
  manual: 'Ручные',
};

export function ReflectionTimeline({ reflections }: ReflectionTimelineProps) {
  // Group reflections by week
  const timelineData = useMemo(() => {
    const weekGroups = reflections.reduce(
      (acc, reflection) => {
        const date = new Date(reflection.startedAt);
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        const weekKey = weekStart.toISOString().split('T')[0];

        if (!acc[weekKey]) {
          acc[weekKey] = {
            week: weekKey,
            date: weekStart,
            scheduled: 0,
            event_driven: 0,
            interest_driven: 0,
            manual: 0,
            totalInsights: 0,
            avgDuration: 0,
            count: 0,
          };
        }

        const type = reflection.triggerType as
          | 'scheduled'
          | 'event_driven'
          | 'interest_driven'
          | 'manual';
        acc[weekKey][type] += 1;
        acc[weekKey].totalInsights += reflection.insightsCreated || 0;
        acc[weekKey].avgDuration += reflection.duration || 0;
        acc[weekKey].count += 1;

        return acc;
      },
      {} as Record<
        string,
        {
          week: string;
          date: Date;
          scheduled: number;
          event_driven: number;
          interest_driven: number;
          manual: number;
          totalInsights: number;
          avgDuration: number;
          count: number;
        }
      >,
    );

    return Object.values(weekGroups)
      .map((data) => ({
        ...data,
        avgDuration: Math.round(data.avgDuration / data.count),
        weekLabel: data.date.toLocaleDateString('ru-RU', {
          day: 'numeric',
          month: 'short',
        }),
      }))
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(-12); // Last 12 weeks
  }, [reflections]);

  // Recent reflections for timeline view
  const recentReflections = useMemo(() => {
    return [...reflections]
      .sort(
        (a, b) =>
          new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
      )
      .slice(0, 8);
  }, [reflections]);

  // Stats by trigger type
  const triggerStats = useMemo(() => {
    const stats = reflections.reduce(
      (acc, reflection) => {
        const type = reflection.triggerType;
        if (!acc[type]) {
          acc[type] = { count: 0, insights: 0, avgDuration: 0 };
        }
        acc[type].count += 1;
        acc[type].insights += reflection.insightsCreated || 0;
        acc[type].avgDuration += reflection.duration || 0;
        return acc;
      },
      {} as Record<
        string,
        { count: number; insights: number; avgDuration: number }
      >,
    );

    return Object.entries(stats).map(([type, data]) => ({
      type,
      ...data,
      avgDuration: Math.round(data.avgDuration / data.count),
    }));
  }, [reflections]);

  return (
    <div className="space-y-6">
      {/* Weekly Activity Chart */}
      <div className="rounded-lg border bg-white p-6">
        <h3 className="mb-4 text-lg font-semibold text-gray-900">
          📈 Активность рефлексий по неделям
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={timelineData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
            <XAxis
              dataKey="weekLabel"
              tick={{ fill: '#6B7280', fontSize: 12 }}
            />
            <YAxis tick={{ fill: '#6B7280', fontSize: 12 }} />
            <Tooltip
              contentStyle={{
                backgroundColor: 'white',
                border: '1px solid #E5E7EB',
                borderRadius: '8px',
                padding: '12px',
              }}
              formatter={(value: number, name: string) => {
                const labels: Record<string, string> = {
                  scheduled: 'Запланированные',
                  event_driven: 'По событиям',
                  interest_driven: 'По интересам',
                  manual: 'Ручные',
                };
                return [value, labels[name] || name];
              }}
            />
            <Legend
              wrapperStyle={{ paddingTop: '20px' }}
              formatter={(value) => triggerTypeLabels[value] || value}
            />
            <Bar dataKey="scheduled" stackId="a" fill="#3B82F6" />
            <Bar dataKey="event_driven" stackId="a" fill="#8B5CF6" />
            <Bar dataKey="interest_driven" stackId="a" fill="#EC4899" />
            <Bar dataKey="manual" stackId="a" fill="#10B981" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Trigger Type Stats */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border bg-white p-6">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">
            🎯 Статистика по типам
          </h3>
          <div className="space-y-3">
            {triggerStats.map((stat) => (
              <div
                key={stat.type}
                className="flex items-center justify-between rounded-lg bg-gray-50 p-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="h-4 w-4 rounded"
                    style={{
                      backgroundColor:
                        triggerTypeColors[stat.type] || '#6B7280',
                    }}
                  />
                  <span className="text-sm font-medium text-gray-900">
                    {triggerTypeLabels[stat.type] || stat.type}
                  </span>
                </div>
                <div className="flex gap-4 text-sm text-gray-600">
                  <span>{stat.count} сессий</span>
                  <span>{stat.insights} инсайтов</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Timeline */}
        <div className="rounded-lg border bg-white p-6">
          <h3 className="mb-4 text-lg font-semibold text-gray-900">
            ⏱️ Недавние рефлексии
          </h3>
          <div className="space-y-3">
            {recentReflections.map((reflection) => (
              <Link
                key={reflection.id}
                href={`/chat/${reflection.chatId}`}
                className="block rounded-lg bg-gray-50 p-3 transition-all hover:bg-gray-100"
              >
                <div className="mb-1 flex items-center justify-between">
                  <span
                    className="rounded px-2 py-0.5 text-xs font-medium text-white"
                    style={{
                      backgroundColor:
                        triggerTypeColors[reflection.triggerType] || '#6B7280',
                    }}
                  >
                    {triggerTypeLabels[reflection.triggerType] ||
                      reflection.triggerType}
                  </span>
                  <span className="text-xs text-gray-500">
                    {new Date(reflection.startedAt).toLocaleDateString(
                      'ru-RU',
                      {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      },
                    )}
                  </span>
                </div>
                <div className="text-sm text-gray-900">{reflection.topic}</div>
                {reflection.insightsCreated > 0 && (
                  <div className="mt-1 text-xs text-gray-500">
                    💡 {reflection.insightsCreated} инсайтов
                  </div>
                )}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
