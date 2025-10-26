'use client';

import { useState, useRef, useEffect } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AvroraMessage } from '@/components/AvroraMessage';
import type { InboxContact, InboxMessage } from '@/lib/db/schema';
import { cn } from '@/lib/utils';
import { Send, Sparkles } from 'lucide-react';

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
      <div className="p-4 border-b border-border/50 flex items-center gap-3 bg-gradient-to-r from-background to-muted/20">
        <Avatar className="ring-2 ring-blue-500/20 shadow-lg">
          <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white font-semibold">{getInitials(contact)}</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-semibold bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">{getContactName(contact)}</p>
          {contact.username && (
            <p className="text-sm text-muted-foreground">@{contact.username}</p>
          )}
        </div>
      </div>

      {/* Сообщения */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => (
          <AvroraMessage
            key={message.id}
            direction={message.direction}
            text={message.text}
            timestamp={message.createdAt}
            generatedByAvrora={message.generatedByAurora}
            showSaveButton={true}
            onSaveToRoom={() => {
              // TODO: показать диалог выбора room
              console.log('Save to room:', message.id);
            }}
          />
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Поле ввода */}
      <div className="p-4 border-t border-border/50 bg-gradient-to-r from-background to-muted/10">
        <div className="flex gap-2">
          <Textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Введите сообщение..."
            className="min-h-[60px] resize-none rounded-2xl shadow-sm border-border/50 focus:border-blue-500 transition-colors"
            disabled={isSending}
          />
          <div className="flex flex-col gap-2">
            <Button
              onClick={handleSend}
              disabled={!inputText.trim() || isSending}
              size="icon"
              className="rounded-2xl shadow-md bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700"
            >
              <Send className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              title="Предложить ответ от Авроры"
              onClick={handleSuggestReply}
              disabled={isSuggesting || isSending}
              className="rounded-2xl shadow-sm border-blue-500/20 hover:bg-blue-500/10 hover:border-blue-500/40"
            >
              <Sparkles
                className={`w-4 h-4 ${isSuggesting ? 'animate-spin text-blue-500' : 'text-blue-500'}`}
              />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
