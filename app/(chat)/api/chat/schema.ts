import { z } from 'zod/v3';
import { VALID_CHAT_MODEL_KEYS } from '@/lib/ai/models';

const textPartSchema = z.object({
  text: z.string().min(1).max(15000),
  type: z.enum(['text']),
});

const filePartSchema = z.object({
  url: z.string().url(),
  mediaType: z.string(),
  type: z.enum(['file']),
});

const partSchema = z.discriminatedUnion('type', [
  textPartSchema,
  filePartSchema,
]);

export const postRequestBodySchema = z.object({
  id: z.string().uuid(),
  message: z.object({
    id: z.string().uuid(),
    createdAt: z.coerce.date(),
    role: z.enum(['user']),
    parts: z.array(partSchema),
  }),
  selectedChatModel: z.enum(VALID_CHAT_MODEL_KEYS),
  selectedVisibilityType: z.enum(['public', 'private']),
  roomId: z.string().uuid().optional(),
});

export type PostRequestBody = z.infer<typeof postRequestBodySchema>;
