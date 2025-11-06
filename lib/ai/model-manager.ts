import type { UserType } from '@/app/(auth)/auth';
import {
  MODEL_REGISTRY,
  DEFAULT_CHAT_MODEL,
  type LanguageModelKey,
  type ModelConfig,
} from './models';

/**
 * ModelManager - центральный сервис для управления моделями
 *
 * Обеспечивает:
 * - Валидацию ключей моделей
 * - Контроль доступа по типу пользователя
 * - Безопасную работу с cookies
 * - Получение конфигурации моделей
 */
export class ModelManager {
  /**
   * Получить полную конфигурацию модели по ключу
   * @throws Error если модель не найдена
   */
  static getModel(key: LanguageModelKey): ModelConfig {
    const model = MODEL_REGISTRY[key];
    if (!model) {
      throw new Error(`Model key "${key}" not found in MODEL_REGISTRY`);
    }
    return model;
  }

  /**
   * Безопасно получить модель (возвращает null при ошибке)
   */
  static getModelSafe(key: string): ModelConfig | null {
    if (!ModelManager.isValidModelKey(key)) {
      return null;
    }
    return MODEL_REGISTRY[key as LanguageModelKey];
  }

  /**
   * Проверить, является ли ключ валидным
   */
  static isValidModelKey(key: string): key is LanguageModelKey {
    return key in MODEL_REGISTRY;
  }

  /**
   * Получить все модели, доступные для типа пользователя
   */
  static getAvailableModels(userType: UserType): ModelConfig[] {
    return Object.values(MODEL_REGISTRY).filter((model) => {
      // Если requiredUserTypes не указан - модель доступна всем
      if (!model.requiredUserTypes) {
        return true;
      }
      // Иначе проверяем, есть ли тип пользователя в списке
      return model.requiredUserTypes.includes(userType);
    });
  }

  /**
   * Получить модели, видимые в UI селекторе для типа пользователя
   */
  static getSelectableModels(userType: UserType): ModelConfig[] {
    return ModelManager.getAvailableModels(userType).filter(
      (model) => model.isVisibleInSelector,
    );
  }

  /**
   * Проверить, имеет ли пользователь доступ к модели
   */
  static hasAccess(modelKey: LanguageModelKey, userType: UserType): boolean {
    const model = ModelManager.getModel(modelKey);

    // Если requiredUserTypes не указан - доступна всем
    if (!model.requiredUserTypes) {
      return true;
    }

    return model.requiredUserTypes.includes(userType);
  }

  /**
   * Валидировать доступ к модели
   * @throws Error если доступ запрещен
   */
  static validateAccess(modelKey: LanguageModelKey, userType: UserType): void {
    if (!ModelManager.hasAccess(modelKey, userType)) {
      const model = ModelManager.getModel(modelKey);
      throw new Error(
        `Access denied: User type "${userType}" cannot use model "${model.name}"`,
      );
    }
  }

  /**
   * Санитизация значения из cookie
   * Возвращает валидный ключ модели или дефолтную модель
   */
  static sanitizeCookie(
    cookieValue: string | undefined,
    userType?: UserType,
  ): LanguageModelKey {
    // Если cookie пустой - возвращаем дефолт
    if (!cookieValue) {
      return DEFAULT_CHAT_MODEL;
    }

    // Проверяем валидность ключа
    if (!ModelManager.isValidModelKey(cookieValue)) {
      console.warn(
        `[ModelManager] Invalid model key in cookie: "${cookieValue}", using default`,
      );
      return DEFAULT_CHAT_MODEL;
    }

    // Если указан userType, проверяем доступ
    if (userType && !ModelManager.hasAccess(cookieValue, userType)) {
      console.warn(
        `[ModelManager] User type "${userType}" has no access to model "${cookieValue}", using default`,
      );
      return DEFAULT_CHAT_MODEL;
    }

    return cookieValue;
  }

  /**
   * Получить ключи всех моделей определенной категории
   */
  static getModelsByCategory(
    category: ModelConfig['category'],
  ): LanguageModelKey[] {
    return Object.values(MODEL_REGISTRY)
      .filter((model) => model.category === category)
      .map((model) => model.key);
  }

  /**
   * Получить ключи моделей с определенной фичей
   */
  static getModelsByFeature(
    feature: keyof ModelConfig['features'],
  ): LanguageModelKey[] {
    return Object.values(MODEL_REGISTRY)
      .filter((model) => model.features[feature])
      .map((model) => model.key);
  }

  /**
   * Получить дефолтную модель
   */
  static getDefaultModel(): LanguageModelKey {
    return DEFAULT_CHAT_MODEL;
  }

  /**
   * Получить конфигурацию дефолтной модели
   */
  static getDefaultModelConfig(): ModelConfig {
    return ModelManager.getModel(DEFAULT_CHAT_MODEL);
  }

  /**
   * Получить ID провайдера для модели
   */
  static getProviderId(modelKey: LanguageModelKey): string {
    return ModelManager.getModel(modelKey).providerId;
  }

  /**
   * Получить все ключи моделей
   */
  static getAllModelKeys(): LanguageModelKey[] {
    return Object.keys(MODEL_REGISTRY) as LanguageModelKey[];
  }

  /**
   * Получить статистику по моделям
   */
  static getStats() {
    const models = Object.values(MODEL_REGISTRY);
    return {
      total: models.length,
      visible: models.filter((m) => m.isVisibleInSelector).length,
      byCategory: models.reduce(
        (acc, model) => {
          acc[model.category] = (acc[model.category] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      ),
      byProvider: models.reduce(
        (acc, model) => {
          acc[model.provider] = (acc[model.provider] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      ),
      withFeatures: {
        streaming: models.filter((m) => m.features.streaming).length,
        tools: models.filter((m) => m.features.tools).length,
        vision: models.filter((m) => m.features.vision).length,
        reasoning: models.filter((m) => m.features.reasoning).length,
      },
    };
  }
}
