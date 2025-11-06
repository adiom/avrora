'use client';

import { useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type { AvroraInterest } from '@/lib/db/schema';

interface InterestEvolutionChartProps {
  interests: AvroraInterest[];
}

const _categoryColors: Record<string, string> = {
  technology: '#3B82F6',
  science: '#8B5CF6',
  art: '#EC4899',
  philosophy: '#6366F1',
  psychology: '#10B981',
  society: '#F59E0B',
  other: '#6B7280',
};

export function InterestEvolutionChart({
  interests,
}: InterestEvolutionChartProps) {
  const chartData = useMemo(() => {
    // Group interests by category and calculate average level
    const categoryData = interests.reduce(
      (acc, interest) => {
        if (!acc[interest.category]) {
          acc[interest.category] = {
            category: interest.category,
            avgLevel: 0,
            count: 0,
            totalExplorations: 0,
          };
        }

        acc[interest.category].avgLevel += interest.interestLevel;
        acc[interest.category].count += 1;
        acc[interest.category].totalExplorations += interest.explorationCount;

        return acc;
      },
      {} as Record<
        string,
        {
          category: string;
          avgLevel: number;
          count: number;
          totalExplorations: number;
        }
      >,
    );

    // Calculate averages and format for chart
    return Object.values(categoryData)
      .map((data) => ({
        category: data.category,
        avgLevel: Number((data.avgLevel / data.count).toFixed(1)),
        count: data.count,
        explorations: data.totalExplorations,
      }))
      .sort((a, b) => b.avgLevel - a.avgLevel);
  }, [interests]);

  // Top interests by level
  const topInterests = useMemo(() => {
    return [...interests]
      .sort((a, b) => b.interestLevel - a.interestLevel)
      .slice(0, 10)
      .map((interest, idx) => ({
        name: interest.topic,
        level: interest.interestLevel,
        explorations: interest.explorationCount,
        rank: idx + 1,
      }));
  }, [interests]);

  return (
    <div className="space-y-6">
      {/* Category Overview */}
      <div className="rounded-lg border bg-white p-6">
        <h3 className="mb-4 text-lg font-semibold text-gray-900">
          📊 Распределение интересов по категориям
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
            <XAxis
              dataKey="category"
              tick={{ fill: '#6B7280', fontSize: 12 }}
              tickFormatter={(value) => {
                const labels: Record<string, string> = {
                  technology: 'Технологии',
                  science: 'Наука',
                  art: 'Искусство',
                  philosophy: 'Философия',
                  psychology: 'Психология',
                  society: 'Общество',
                  other: 'Другое',
                };
                return labels[value] || value;
              }}
            />
            <YAxis
              tick={{ fill: '#6B7280', fontSize: 12 }}
              label={{
                value: 'Средний уровень интереса',
                angle: -90,
                position: 'insideLeft',
                style: { fill: '#6B7280', fontSize: 12 },
              }}
              domain={[0, 10]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'white',
                border: '1px solid #E5E7EB',
                borderRadius: '8px',
                padding: '12px',
              }}
              formatter={(value: number, name: string) => {
                if (name === 'avgLevel') {
                  return [value, 'Уровень'];
                }
                if (name === 'count') {
                  return [value, 'Количество'];
                }
                if (name === 'explorations') {
                  return [value, 'Исследований'];
                }
                return [value, name];
              }}
            />
            <Legend
              wrapperStyle={{ paddingTop: '20px' }}
              formatter={(value) => {
                if (value === 'avgLevel') {
                  return 'Средний уровень';
                }
                if (value === 'count') {
                  return 'Количество интересов';
                }
                if (value === 'explorations') {
                  return 'Всего исследований';
                }
                return value;
              }}
            />
            <Area
              type="monotone"
              dataKey="avgLevel"
              stroke="#8B5CF6"
              fill="#8B5CF6"
              fillOpacity={0.6}
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="count"
              stroke="#3B82F6"
              fill="#3B82F6"
              fillOpacity={0.4}
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="explorations"
              stroke="#10B981"
              fill="#10B981"
              fillOpacity={0.3}
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Top 10 Interests */}
      <div className="rounded-lg border bg-white p-6">
        <h3 className="mb-4 text-lg font-semibold text-gray-900">
          🏆 Топ-10 интересов
        </h3>
        <div className="space-y-3">
          {topInterests.map((interest) => (
            <div
              key={interest.name}
              className="flex items-center justify-between rounded-lg bg-gray-50 p-3 transition-all hover:bg-gray-100"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-100 text-sm font-bold text-purple-600">
                  {interest.rank}
                </span>
                <div>
                  <div className="font-medium text-gray-900">
                    {interest.name}
                  </div>
                  <div className="text-xs text-gray-500">
                    {interest.explorations} исследований
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-200">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 to-pink-500"
                    style={{ width: `${interest.level * 10}%` }}
                  />
                </div>
                <span className="w-12 text-right text-sm font-semibold text-gray-900">
                  {interest.level}/10
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
