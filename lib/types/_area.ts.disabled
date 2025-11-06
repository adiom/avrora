import type { Area, AreaItem, Chat, Document } from '@/lib/db/schema';

export const AREA_RESOURCE_TYPES = [
  'chat',
  'document',
  'artifact',
  'message',
] as const;

export type AreaResourceType = (typeof AREA_RESOURCE_TYPES)[number];

export interface AreaSummary {
  readonly area: Area;
  readonly itemsCount: number;
}

export interface AreaMeta {
  readonly id: string;
  readonly name: string;
  readonly icon: string | null;
  readonly color: string | null;
}

export interface AreaItemDetails extends AreaItem {
  readonly chat?: Pick<Chat, 'id' | 'title' | 'createdAt' | 'visibility'>;
  readonly document?: Pick<Document, 'id' | 'title' | 'createdAt' | 'kind'>;
}
