'use client';

import { motion } from 'motion/react';
import Link from 'next/link';
import { MessageSquare, Clock, Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Chat } from '@/lib/db/schema';

interface ChatHistoryProps {
  chats: Array<{
    id: string;
    title: string;
    createdAt: Date;
    visibility: 'public' | 'private';
  }>;
  className?: string;
  limit?: number;
}

export function ChatHistory({ chats, className, limit = 5 }: ChatHistoryProps) {
  // Берем только первые N чатов
  const recentChats = chats.slice(0, limit);

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return 'только что';
    if (diffInSeconds < 3600)
      return `${Math.floor(diffInSeconds / 60)} мин назад`;
    if (diffInSeconds < 86400)
      return `${Math.floor(diffInSeconds / 3600)} ч назад`;
    if (diffInSeconds < 604800)
      return `${Math.floor(diffInSeconds / 86400)} д назад`;
    return date.toLocaleDateString('ru-RU');
  };

  return (
    <div className={cn('w-full max-w-5xl mx-auto', className)}>
      {/* Заголовок истории чатов */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.6 }}
        className="mb-6"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <MessageSquare className="h-4 w-4 text-white" />
          </div>
          <h2 className="text-xl font-semibold text-foreground">
            История чатов
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Ваши последние разговоры
        </p>
      </motion.div>

      {/* Сетка истории чатов */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.6 }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {recentChats.map((chat, index) => (
            <motion.div
              key={chat.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + index * 0.1, duration: 0.5 }}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <Link href={`/chat/${chat.id}`} className="block group">
                <div className="bg-gradient-to-br from-blue-50/80 to-indigo-50/80 dark:from-slate-800/60 dark:to-slate-700/60 backdrop-blur-sm rounded-2xl p-4 border border-blue-200/50 dark:border-slate-600/50 hover:border-blue-300/70 dark:hover:border-slate-500/70 transition-all duration-300 hover:shadow-lg hover:shadow-blue-200/20 dark:hover:shadow-slate-600/20 relative overflow-hidden h-full">
                  {/* Индикатор видимости */}
                  <div className="absolute top-2 right-2">
                    {chat.visibility === 'public' ? (
                      <Eye className="w-4 h-4 text-green-500" />
                    ) : (
                      <div className="w-2 h-2 bg-gray-400 rounded-full" />
                    )}
                  </div>

                  {/* Заголовок чата */}
                  <div className="mb-3">
                    <h4 className="font-medium text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors duration-300 line-clamp-2">
                      {chat.title}
                    </h4>
                  </div>

                  {/* Время создания */}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="w-3 h-3" />
                    <span>{formatTimeAgo(chat.createdAt)}</span>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
