'use client';

import { useState, useEffect } from 'react';
import { ContactList } from './contact-list';
import { MessageThread } from './message-thread';
import { BotSetup } from './bot-setup';
import type { InboxContact, InboxMessage } from '@/lib/db/schema';

export function InboxLayout() {
  const [contacts, setContacts] = useState<InboxContact[]>([]);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    null,
  );
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [botConfigured, setBotConfigured] = useState<boolean | null>(null);

  // Проверяем настройку бота
  useEffect(() => {
    async function checkBotConfig() {
      try {
        const response = await fetch('/api/inbox/bot-status');
        if (response.ok) {
          const data = await response.json();
          setBotConfigured(data.configured);
        }
      } catch (error) {
        console.error('Error checking bot status:', error);
        setBotConfigured(false);
      }
    }

    checkBotConfig();
  }, []);

  // Загружаем список контактов
  useEffect(() => {
    if (botConfigured === false) return;

    async function loadContacts() {
      try {
        const response = await fetch('/api/inbox/contacts');
        if (!response.ok) throw new Error('Failed to fetch contacts');
        const data = await response.json();
        setContacts(data);
      } catch (error) {
        console.error('Error loading contacts:', error);
      } finally {
        setLoading(false);
      }
    }

    loadContacts();

    // Автообновление каждые 3 секунды
    const interval = setInterval(loadContacts, 3000);

    return () => clearInterval(interval);
  }, [botConfigured]);

  // Загружаем сообщения при выборе контакта
  useEffect(() => {
    if (!selectedContactId) {
      setMessages([]);
      return;
    }

    async function loadMessages() {
      try {
        const response = await fetch(
          `/api/inbox/messages?contactId=${selectedContactId}`,
        );
        if (!response.ok) throw new Error('Failed to fetch messages');
        const data = await response.json();
        setMessages(data);

        // Обнуляем unreadCount для выбранного контакта
        setContacts((prev) =>
          prev.map((c) =>
            c.id === selectedContactId ? { ...c, unreadCount: 0 } : c,
          ),
        );
      } catch (error) {
        console.error('Error loading messages:', error);
      }
    }

    loadMessages();

    // Автообновление сообщений каждые 2 секунды
    const interval = setInterval(loadMessages, 12000);

    return () => clearInterval(interval);
  }, [selectedContactId]);

  const handleSendMessage = async (text: string, generatedByAurora = false) => {
    if (!selectedContactId) return;

    try {
      const response = await fetch('/api/inbox/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contactId: selectedContactId,
          text,
          generatedByAurora,
        }),
      });

      if (!response.ok) throw new Error('Failed to send message');

      const newMessage: InboxMessage = await response.json();
      setMessages((prev) => [...prev, newMessage]);
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const selectedContact = contacts.find((c) => c.id === selectedContactId);

  // Показываем настройку бота если не настроен
  if (botConfigured === false) {
    return <BotSetup onConfigured={() => setBotConfigured(true)} />;
  }

  // Показываем загрузку пока проверяем
  if (botConfigured === null) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-muted-foreground">Загрузка...</div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background">
      {/* Левая панель: список контактов */}
      <div className="w-80 border-r border-border flex-shrink-0">
        <ContactList
          contacts={contacts}
          selectedContactId={selectedContactId}
          onSelectContact={setSelectedContactId}
          loading={loading}
        />
      </div>

      {/* Правая панель: переписка */}
      <div className="flex-1 flex flex-col">
        {selectedContact ? (
          <MessageThread
            contact={selectedContact}
            messages={messages}
            onSendMessage={handleSendMessage}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center text-muted-foreground">
            Выберите контакт для просмотра сообщений
          </div>
        )}
      </div>
    </div>
  );
}
