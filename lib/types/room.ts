import type { Room, RoomItem, Chat, Document } from '@/lib/db/schema';

export const ROOM_RESOURCE_TYPES = ['chat', 'document', 'artifact', 'message'] as const;

export type RoomResourceType = (typeof ROOM_RESOURCE_TYPES)[number];

export interface RoomSummary {
  readonly room: Room;
  readonly itemsCount: number;
}

export interface RoomMeta {
  readonly id: string;
  readonly name: string;
  readonly icon: string | null;
  readonly color: string | null;
}

export interface RoomItemDetails extends RoomItem {
  readonly chat?: Pick<Chat, 'id' | 'title' | 'createdAt' | 'visibility'>;
  readonly document?: Pick<Document, 'id' | 'title' | 'createdAt' | 'kind'>;
}
