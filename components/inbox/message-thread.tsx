'use client';

import { useState, useRef, useEffect } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import type { InboxContact, InboxMessage } from '@/lib/db/schema';
import { cn } from '@/lib/utils';
import { Send, Sparkles, Bookmark } from 'lucide-react';

interface MessageThreadProps {
  contact: InboxContact;
  messages: InboxMessage[];
  onSendMessage: (text: string, generatedByAurora?: boolean) => Promise<void>;
}

export function MessageThread({
  contact,
  messages,
  onSendMessage,
}: MessageThreadProps) {
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!inputText.trim() || isSending) return;

    setIsSending(true);
    try {
      await onSendMessage(inputText);
      setInputText('');
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestReply = async () => {
    setIsSuggesting(true);
    try {
      const response = await fetch('/api/inbox/suggest-reply', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contactId: contact.id,
          tone: 'friendly',
        }),
      });

      if (!response.ok) throw new Error('Failed to suggest reply');

      // Читаем stream
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let suggestedText = '';

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('0:')) {
              const text = line.slice(2).replace(/^"/, '').replace(/"$/, '');
              suggestedText += text;
              setInputText(suggestedText);
            }
          }
        }
      }
    } catch (error) {
      console.error('Error suggesting reply:', error);
    } finally {
      setIsSuggesting(false);
    }
  };

  const getContactName = (contact: InboxContact) => {
    if (contact.firstName || contact.lastName) {
      return `${contact.firstName || ''} ${contact.lastName || ''}`.trim();
    }
    if (contact.username) {
      return `@${contact.username}`;
    }
    return `User ${contact.telegramId}`;
  };

  const getInitials = (contact: InboxContact) => {
    const name = getContactName(contact);
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Шапка */}
      <div className="p-4 border-b border-border flex items-center gap-3">
        <Avatar>
          <AvatarFallback>{getInitials(contact)}</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-semibold">{getContactName(contact)}</p>
          {contact.username && (
            <p className="text-sm text-muted-foreground">@{contact.username}</p>
          )}
        </div>
      </div>

      {/* Сообщения */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={cn(
              'flex group',
              message.direction === 'outgoing'
                ? 'justify-end'
                : 'justify-start',
            )}
          >
            <div className="flex items-start gap-2">
              {message.direction === 'incoming' && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8"
                  onClick={() => {
                    // TODO: показать диалог выбора room
                    console.log('Save to room:', message.id);
                  }}
                  title="Сохранить в room"
                >
                  <Bookmark className="w-4 h-4" />
                </Button>
              )}
              <div
                className={cn(
                  'max-w-[70%] rounded-2xl px-4 py-2',
                  message.direction === 'outgoing'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted',
                )}
              >
                <p className="whitespace-pre-wrap break-words">
                  {message.text}
                </p>
                {message.generatedByAurora && (
                  <div className="flex items-center gap-1 mt-1 text-xs opacity-70">
                    <Sparkles className="w-3 h-3" />
                    <span>Avrora</span>
                  </div>
                )}
                <p className="text-xs mt-1 opacity-70">
                  {new Date(message.createdAt).toLocaleTimeString('ru-RU', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Поле ввода */}
      <div className="p-4 border-t border-border">
        <div className="flex gap-2">
          <Textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Введите сообщение..."
            className="min-h-[60px] resize-none"
            disabled={isSending}
          />
          <div className="flex flex-col gap-2">
            <Button
              onClick={handleSend}
              disabled={!inputText.trim() || isSending}
              size="icon"
            >
              <Send className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              title="Предложить ответ от Авроры"
              onClick={handleSuggestReply}
              disabled={isSuggesting || isSending}
            >
              <Sparkles
                className={`w-4 h-4 ${isSuggesting ? 'animate-spin' : ''}`}
              />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
