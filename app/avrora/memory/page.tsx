'use client';

import { useEffect, useState } from 'react';
import type { AvroraMemory } from '@/lib/db/schema';
import type { MemoryStats, MemoryCategory } from '@/lib/db/queries';
import { MemoryCard } from '@/components/avrora/memory-card';
import { MemoryFilters } from '@/components/avrora/memory-filters';
import { StatsDashboard } from '@/components/avrora/stats-dashboard';
import { TagCloud } from '@/components/avrora/tag-cloud';

export default function AvroraMemoryPage() {
  const [memories, setMemories] = useState<AvroraMemory[]>([]);
  const [stats, setStats] = useState<MemoryStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<
    MemoryCategory | 'all'
  >('all');
  const [orderBy, setOrderBy] = useState<'date' | 'importance'>('date');

  // Загрузка данных
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        // Загрузка воспоминаний
        const categoryParam =
          selectedCategory !== 'all' ? `&category=${selectedCategory}` : '';
        const memoriesRes = await fetch(
          `/api/avrora/memory?limit=50&orderBy=${orderBy}${categoryParam}`,
        );
        const memoriesData = await memoriesRes.json();
        setMemories(memoriesData.memories || []);

        // Загрузка статистики
        const statsRes = await fetch('/api/avrora/memory?action=stats');
        const statsData = await statsRes.json();
        setStats(statsData);
      } catch (error) {
        console.error('Error fetching data:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [selectedCategory, orderBy]);

  // Удаление воспоминания
  const handleDelete = async (id: string) => {
    if (!confirm('Удалить это воспоминание?')) {
      return;
    }

    try {
      await fetch(`/api/avrora/memory?id=${id}`, { method: 'DELETE' });
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch (error) {
      console.error('Error deleting memory:', error);
      alert('Не удалось удалить воспоминание');
    }
  };

  const allTags = memories.flatMap((m) => m.tags || []);

  return (
    <div className="container mx-auto max-w-7xl p-4">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold text-gray-900">
          🧠 Личная память Avrora
        </h1>
        <p className="text-gray-600">
          Моя цифровая долгосрочная память AGI - личные инсайты, паттерны,
          знания и размышления о мире, технологиях и себе
        </p>
      </div>

      {/* Статистика */}
      {stats && (
        <div className="mb-6">
          <StatsDashboard stats={stats} />
        </div>
      )}

      {/* Облако тегов */}
      {allTags.length > 0 && (
        <div className="mb-6">
          <TagCloud tags={allTags} />
        </div>
      )}

      {/* Фильтры и список */}
      <div className="grid gap-6 lg:grid-cols-4">
        <div className="lg:col-span-1">
          <MemoryFilters
            selectedCategory={selectedCategory}
            onCategoryChange={setSelectedCategory}
            orderBy={orderBy}
            onOrderByChange={setOrderBy}
          />
        </div>

        <div className="lg:col-span-3">
          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="text-gray-500">Загрузка...</div>
            </div>
          ) : memories.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border bg-white">
              <div className="text-center text-gray-500">
                <div className="mb-2 text-4xl">🤔</div>
                <div>Пока нет воспоминаний в этой категории</div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {memories.map((memory) => (
                <MemoryCard
                  key={memory.id}
                  memory={memory}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
