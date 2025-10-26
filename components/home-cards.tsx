'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { MessageSquare, Folder, FileText, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RoomMeta } from '@/lib/types/room';
import type { Chat } from '@/lib/db/schema';

interface ChatCard {
  id: string;
  title: string;
  lastMessage?: string;
  timestamp?: string;
  unreadCount?: number;
}

interface RoomCard {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  chatCount?: number;
}

interface HomeCardsProps {
  recentChats?: ChatCard[];
  rooms?: RoomCard[];
  className?: string;
}

export function HomeCards({
  recentChats = [],
  rooms = [],
  className,
}: HomeCardsProps) {
  // Mock данные для демонстрации - 9 чатов
  const mockChats: ChatCard[] =
    recentChats.length > 0
      ? recentChats
      : [
          {
            id: '1',
            title: 'Обсуждение проекта Aurora',
            lastMessage: 'Нужно доработать дизайн главной страницы',
            timestamp: '2 мин назад',
            unreadCount: 2,
          },
          {
            id: '2',
            title: 'Планирование функций',
            lastMessage: 'Добавим анимации переходов',
            timestamp: '1 час назад',
          },
          {
            id: '3',
            title: 'Техническая поддержка',
            lastMessage: 'Пользователи жалуются на медленную загрузку',
            timestamp: '3 часа назад',
            unreadCount: 1,
          },
          {
            id: '4',
            title: 'Новые идеи',
            lastMessage: 'Что если добавить голосовые сообщения?',
            timestamp: '5 часов назад',
          },
          {
            id: '5',
            title: 'Баги и исправления',
            lastMessage: 'Исправили проблему с авторизацией',
            timestamp: '1 день назад',
          },
          {
            id: '6',
            title: 'UI/UX обсуждение',
            lastMessage: 'Новый дизайн кнопок понравился всем',
            timestamp: '2 дня назад',
          },
          {
            id: '7',
            title: 'Интеграции',
            lastMessage: 'Подключили новый API для уведомлений',
            timestamp: '3 дня назад',
          },
          {
            id: '8',
            title: 'Тестирование',
            lastMessage: 'Все тесты прошли успешно',
            timestamp: '4 дня назад',
          },
          {
            id: '9',
            title: 'Документация',
            lastMessage: 'Обновили README с новыми инструкциями',
            timestamp: '1 неделя назад',
          },
        ];

  const mockRooms: RoomCard[] =
    rooms.length > 0
      ? rooms
      : [
          {
            id: '1',
            name: 'Разработка',
            icon: '⚡',
            color: '#f59e0b',
            chatCount: 12,
          },
          {
            id: '2',
            name: 'Дизайн',
            icon: '🎨',
            color: '#8b5cf6',
            chatCount: 8,
          },
          {
            id: '3',
            name: 'Маркетинг',
            icon: '📈',
            color: '#10b981',
            chatCount: 5,
          },
          {
            id: '4',
            name: 'Продажи',
            icon: '💰',
            color: '#ef4444',
            chatCount: 3,
          },
          {
            id: '5',
            name: 'Поддержка',
            icon: '🛠️',
            color: '#06b6d4',
            chatCount: 7,
          },
        ];

  return (
    <div className={cn('w-full max-w-5xl mx-auto space-y-6', className)}>
      {/* Недавние чаты - 3x3 сетка */}
      {mockChats.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
        >
          <div className="grid grid-cols-3 gap-4">
            {mockChats.map((chat, index) => (
              <motion.div
                key={chat.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + index * 0.1, duration: 0.5 }}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <Link href={`/chat/${chat.id}`} className="block group">
                  <div className="bg-gradient-to-br from-blue-50/80 to-indigo-50/80 dark:from-slate-800/60 dark:to-slate-700/60 backdrop-blur-sm rounded-2xl p-4 border border-blue-200/50 dark:border-slate-600/50 hover:border-blue-300/70 dark:hover:border-slate-500/70 transition-all duration-300 hover:shadow-lg hover:shadow-blue-200/20 dark:hover:shadow-slate-600/20 relative overflow-hidden">
                    {/* Индикатор чата */}
                    <div className="absolute top-2 right-2 w-2 h-2 bg-blue-400 rounded-full"></div>
                    <div className="flex items-start justify-between mb-2">
                      <h4 className="font-medium text-foreground group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors duration-300">
                        {chat.title}
                      </h4>
                      {chat.unreadCount && chat.unreadCount > 0 && (
                        <span className="bg-gradient-to-r from-orange-400 to-pink-400 text-white text-xs px-2 py-1 rounded-full font-medium">
                          {chat.unreadCount}
                        </span>
                      )}
                    </div>
                    {chat.lastMessage && (
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                        {chat.lastMessage}
                      </p>
                    )}
                    {chat.timestamp && (
                      <p className="text-xs text-muted-foreground/60">
                        {chat.timestamp}
                      </p>
                    )}
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Комнаты */}
      {mockRooms.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
        >
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {mockRooms.map((room, index) => (
              <motion.div
                key={room.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + index * 0.1, duration: 0.5 }}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
              >
                <Link href={`/rooms/${room.id}`} className="block group">
                  <div className="bg-gradient-to-br from-emerald-50/80 to-teal-50/80 dark:from-slate-800/60 dark:to-slate-700/60 backdrop-blur-sm rounded-2xl p-4 border border-emerald-200/50 dark:border-slate-600/50 hover:border-emerald-300/70 dark:hover:border-slate-500/70 transition-all duration-300 hover:shadow-lg hover:shadow-emerald-200/20 dark:hover:shadow-slate-600/20 relative overflow-hidden">
                    {/* Индикатор комнаты */}
                    <div
                      className="absolute top-2 right-2 w-3 h-3 rounded-full"
                      style={{ backgroundColor: room.color }}
                    ></div>
                    <div className="flex items-center gap-3 mb-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-lg font-semibold shadow-sm"
                        style={{ backgroundColor: room.color }}
                      >
                        {room.icon || <Sparkles className="h-5 w-5" />}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-foreground group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors duration-300">
                          {room.name}
                        </h4>
                        {room.chatCount && (
                          <p className="text-sm text-muted-foreground">
                            {room.chatCount} чатов
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Предложения Авроры */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.6 }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'Нарисуй словами',
              label: 'чувства города',
              action: 'Если бы у города были чувства, какими они были бы?',
            },
            {
              title: 'Представь диалог',
              label: 'чайник и тостер',
              action:
                'Представь диалог между чайником и тостером на кухне ночью.',
            },
            {
              title: 'Объясни через метафору',
              label: 'интернет как океан',
              action: 'Объясни интернет как океан: кто там рыбы, а кто акулы?',
            },
            {
              title: 'Создай историю',
              label: 'робот-поэт',
              action:
                'Напиши стихотворение от имени робота, который впервые увидел закат.',
            },
            {
              title: 'Придумай игру',
              label: 'для детей',
              action:
                'Придумай веселую игру для детей, которая учит программированию.',
            },
            {
              title: 'Реши загадку',
              label: 'философская',
              action: 'Что тяжелее: килограмм пуха или килограмм грусти?',
            },
          ].map((suggestion, index) => (
            <motion.div
              key={suggestion.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 + index * 0.1, duration: 0.5 }}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="bg-gradient-to-br from-violet-50/80 to-purple-50/80 dark:from-slate-800/80 dark:to-slate-700/80 backdrop-blur-sm rounded-2xl p-4 border border-violet-200/50 dark:border-slate-600/50 hover:border-violet-300/70 dark:hover:border-slate-500/70 transition-all duration-300 hover:shadow-lg hover:shadow-violet-200/20 dark:hover:shadow-slate-600/20 cursor-pointer relative overflow-hidden">
                {/* Индикатор предложения */}
                <div className="absolute top-2 right-2 w-2 h-2 bg-violet-400 rounded-full animate-pulse"></div>
                <div className="flex flex-col gap-2">
                  <span className="font-medium text-foreground group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors duration-300">
                    {suggestion.title}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {suggestion.label}
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>

      {/* Пустые карточки для данных от Авроры */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8, duration: 0.6 }}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((index) => (
            <motion.div
              key={`empty-${index}`}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 + index * 0.1, duration: 0.5 }}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="bg-gradient-to-br from-amber-50/80 to-orange-50/80 dark:from-slate-800/40 dark:to-slate-700/40 backdrop-blur-sm rounded-2xl p-4 border border-amber-200/50 dark:border-slate-600/30 hover:border-amber-300/70 dark:hover:border-slate-500/50 transition-all duration-300 hover:shadow-lg hover:shadow-amber-200/20 dark:hover:shadow-slate-600/20 cursor-pointer relative overflow-hidden">
                {/* Индикатор данных */}
                <div className="absolute top-2 right-2 w-2 h-2 bg-amber-400 rounded-full animate-pulse"></div>
                <div className="flex items-center justify-center h-20">
                  <div className="text-center">
                    <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-700 mx-auto mb-2 animate-pulse" />
                    <div className="text-sm text-muted-foreground">
                      Ожидание данных...
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
