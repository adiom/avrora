'use client';

import { useState, useEffect } from 'react';
import { ContactList } from './contact-list';
import { MessageThread } from './message-thread';
import { BotSetup } from './bot-setup';
import { ImportChatDialog } from './import-chat-dialog';
import { AvroraSuggestionsPanel } from './avrora-suggestions-panel';
import type { InboxContact, InboxMessage } from '@/lib/db/schema';

export function InboxLayout() {
  const [contacts, setContacts] = useState<InboxContact[]>([]);
  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    null,
  );
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [botConfigured, setBotConfigured] = useState<boolean | null>(null);
  const [isSuggestionsPanelCollapsed, setIsSuggestionsPanelCollapsed] =
    useState(false);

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
    if (botConfigured === false) {
      return;
    }

    async function loadContacts() {
      try {
        const response = await fetch('/api/inbox/contacts');
        if (!response.ok) {
          throw new Error('Failed to fetch contacts');
        }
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
        if (!response.ok) {
          throw new Error('Failed to fetch messages');
        }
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

  const handleSendMessage = async (text: string, generatedByAvrora = false) => {
    if (!selectedContactId) {
      return;
    }

    try {
      const response = await fetch('/api/inbox/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contactId: selectedContactId,
          text,
          generatedByAvrora,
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

  const getContactName = (contact: InboxContact) => {
    if (contact.firstName || contact.lastName) {
      return `${contact.firstName || ''} ${contact.lastName || ''}`.trim();
    }
    if (contact.username) {
      return `@${contact.username}`;
    }
    return `User ${contact.telegramId}`;
  };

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
    <div className=" bg-background w-full h-full">
      <div className="flex w-full max-w-6xl h-[calc(100vh-2rem)] bg-background border border-border rounded-lg overflow-hidden shadow-sm">
        {/* Левая панель: список контактов */}
        <div className="w-80 border-r border-border flex-shrink-0 flex flex-col">
          <div className="p-4 border-b border-border/50 flex items-center justify-between bg-gradient-to-r from-background to-muted/20">
            <h2 className="text-lg font-semibold bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
              Сообщения
            </h2>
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

        {/* Панель подсказок Авроры */}
        {selectedContact && (
          <AvroraSuggestionsPanel
            contactName={getContactName(selectedContact)}
            isCollapsed={isSuggestionsPanelCollapsed}
            onToggleCollapse={() =>
              setIsSuggestionsPanelCollapsed(!isSuggestionsPanelCollapsed)
            }
          />
        )}
      </div>
    </div>
  );
}
