import type { UserType } from '@/app/(auth)/auth';
import type { ChatModel } from './models';

interface Entitlements {
  maxMessagesPerDay: number;
  availableChatModelIds: Array<ChatModel['id']>;
}

export const entitlementsByUserType: Record<UserType, Entitlements> = {
  /*
   * For users without an account
   */
  guest: {
    maxMessagesPerDay: 2,
    availableChatModelIds: [
      'chat-model',
      'chat-model-reasoning',
      'lmstudio-model',
      'sonar-pro',
      'openai-gpt-5'
    ],
  },

  /*
   * For users with an account
   */
  regular: {
    maxMessagesPerDay: 500,
    availableChatModelIds: [
      'chat-model',
      'chat-model-reasoning',
      'lmstudio-model',
      'sonar-pro',
      'openai-gpt-5'
    ],
  },

  /*
   * TODO: For users with an account and a paid membership
   */
};
