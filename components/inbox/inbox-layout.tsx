'use client';

import { useState, useEffect } from 'react';
import { ContactList } from './contact-list';
import { MessageThread } from './message-thread';
import { BotSetup } from './bot-setup';
import { ImportChatDialog } from './import-chat-dialog';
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

    // Автообновление каждые 30 секунд
    const interval = setInterval(loadContacts, 30000);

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

    // Автообновление сообщений каждые 30 секунд
    const interval = setInterval(loadMessages, 30000);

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

      if (!response.ok) {
        console.error(
          'Ошибка при отправке сообщения:',
          response.status,
          response.statusText,
        );
        throw new Error('Failed to send message');
      }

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

  const handleImportComplete = () => {
    // Перезагружаем контакты после импорта
    fetch('/api/inbox/contacts')
      .then((res) => res.json())
      .then((data) => setContacts(data))
      .catch((err) => console.error('Error reloading contacts:', err));
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Левая панель: список контактов */}
      <div className="w-80 border-r border-border flex-shrink-0 flex flex-col">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-lg font-semibold">Сообщения</h2>
          <ImportChatDialog onImportComplete={handleImportComplete} />
        </div>
        <div className="flex-1 overflow-hidden">
          <ContactList
            contacts={contacts}
            selectedContactId={selectedContactId}
            onSelectContact={setSelectedContactId}
            loading={loading}
          />
        </div>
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
