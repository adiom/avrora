import type { UserType } from '@/app/(auth)/auth';
import { MODEL_REGISTRY, type LanguageModelKey } from './models';

interface Entitlements {
  maxMessagesPerDay: number;
  availableChatModelIds: LanguageModelKey[];
}

/**
 * Получить все видимые в селекторе модели
 * (автоматически генерируется из MODEL_REGISTRY)
 */
const getSelectableModelIds = (): LanguageModelKey[] => {
  return Object.values(MODEL_REGISTRY)
    .filter((model) => model.isVisibleInSelector)
    .map((model) => model.key);
};

export const entitlementsByUserType: Record<UserType, Entitlements> = {
  /**
   * For users without an account
   * Ограниченный доступ к моделям
   */
  guest: {
    maxMessagesPerDay: 2,
    availableChatModelIds: getSelectableModelIds(),
  },

  /**
   * For users with an account
   * Полный доступ ко всем видимым моделям
   */
  regular: {
    maxMessagesPerDay: 500,
    availableChatModelIds: getSelectableModelIds(),
  },

  /**
   * TODO: For users with an account and a paid membership
   * В будущем можно добавить эксклюзивные модели
   */
};
