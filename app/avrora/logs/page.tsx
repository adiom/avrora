'use client';

import { useEffect, useState } from 'react';
import { type Chat } from '@/lib/db/schema';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';

export default function AvroraLogsPage() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchChats() {
      try {
        const res = await fetch('/api/avrora/reflection?limit=50');
        const data = await res.json();
        setChats(data.chats || []);
      } catch (error) {
        console.error('Error fetching reflection chats:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchChats();
  }, []);

  return (
    <div className="container mx-auto max-w-5xl p-4">
      <div className="mb-8">
        <h1 className="mb-2 text-3xl font-bold text-gray-900">
          📝 Логи саморефлексии Avrora
        </h1>
        <p className="text-gray-600">
          Фоновая активность AGI - что Avrora изучает и о чём размышляет
        </p>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="text-gray-500">Загрузка...</div>
        </div>
      ) : chats.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-lg border bg-white">
          <div className="text-center text-gray-500">
            <div className="mb-2 text-4xl">🤖</div>
            <div>Пока нет логов саморефлексии</div>
            <div className="mt-2 text-sm">
              Фоновый процесс будет запущен позже
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {chats.map((chat) => (
            <Link
              key={chat.id}
              href={`/chat/${chat.id}`}
              className="block rounded-lg border bg-white p-4 transition-all hover:border-purple-300 hover:shadow-md"
            >
              <div className="mb-1 flex items-center justify-between">
                <h3 className="font-medium text-gray-900">{chat.title}</h3>
                <span className="rounded-full bg-purple-100 px-2 py-1 text-xs text-purple-700">
                  Рефлексия
                </span>
              </div>
              <div className="text-sm text-gray-500">
                {formatDistanceToNow(new Date(chat.createdAt), {
                  addSuffix: true,
                  locale: ru,
                })}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
