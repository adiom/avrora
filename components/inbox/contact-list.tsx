'use client';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import type { InboxContact } from '@/lib/db/schema';
import { cn } from '@/lib/utils';

interface ContactListProps {
  contacts: InboxContact[];
  selectedContactId: string | null;
  onSelectContact: (contactId: string) => void;
  loading: boolean;
}

export function ContactList({
  contacts,
  selectedContactId,
  onSelectContact,
  loading,
}: ContactListProps) {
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

  if (loading) {
    return (
      <div className="p-4 space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="animate-pulse">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-muted rounded-full" />
              <div className="flex-1">
                <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (contacts.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground">Нет сообщений</div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border">
        <h2 className="text-lg font-semibold">Сообщения</h2>
      </div>

      <div className="flex-1 overflow-y-auto">
        {contacts.map((contact) => (
          <button
            type="button"
            key={contact.id}
            onClick={() => onSelectContact(contact.id)}
            className={cn(
              'w-full p-4 flex items-center gap-3 hover:bg-muted/50 transition-colors border-b border-border',
              selectedContactId === contact.id && 'bg-muted',
            )}
          >
            <Avatar>
              <AvatarFallback>{getInitials(contact)}</AvatarFallback>
            </Avatar>

            <div className="flex-1 min-w-0 text-left">
              <div className="flex items-center justify-between mb-1">
                <p className="font-medium truncate">
                  {getContactName(contact)}
                </p>
                {contact.unreadCount > 0 && (
                  <Badge variant="default" className="ml-2 shrink-0">
                    {contact.unreadCount}
                  </Badge>
                )}
              </div>
              {contact.username && (
                <p className="text-xs text-muted-foreground truncate">
                  @{contact.username}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
