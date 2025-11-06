import { useEffect, useRef, useState } from 'react';
import { safeLog } from '@/lib/utils/safe-logger';

export type ModelSwitchEvent = {
  modelId: string;
  modelName: string;
  reason?: string;
};

export type UseModelSwitchOptions = {
  initialModelId: string;
  onModelSwitch?: (event: ModelSwitchEvent) => void;
};

/**
 * Хук для отслеживания смены модели через AI Tool
 * Слушает события из stream и обновляет текущую модель
 */
export function useModelSwitch(options: UseModelSwitchOptions) {
  const { initialModelId, onModelSwitch } = options;

  const [currentModelId, setCurrentModelId] = useState(initialModelId);
  const [switchHistory, setSwitchHistory] = useState<ModelSwitchEvent[]>([]);

  // Ref для актуального modelId в колбэках
  const currentModelIdRef = useRef(currentModelId);

  useEffect(() => {
    currentModelIdRef.current = currentModelId;
  }, [currentModelId]);

  /**
   * Обработчик смены модели из AI Tool
   */
  const handleModelSwitch = (event: ModelSwitchEvent) => {
    safeLog.info('[useModelSwitch] смена модели', {
      from: currentModelIdRef.current,
      to: event.modelId,
      reason: event.reason,
    });

    setCurrentModelId(event.modelId);

    // Добавляем в историю
    setSwitchHistory((prev) => [
      ...prev,
      {
        ...event,
        modelName: event.modelName || event.modelId,
      },
    ]);

    onModelSwitch?.(event);
  };

  /**
   * Ручное переключение модели (fallback)
   */
  const switchModel = (modelId: string, modelName?: string) => {
    handleModelSwitch({
      modelId,
      modelName: modelName || modelId,
      reason: 'manual',
    });
  };

  /**
   * Сброс модели на начальную
   */
  const resetModel = () => {
    setCurrentModelId(initialModelId);
    safeLog.debug('[useModelSwitch] сброс на начальную модель', {
      modelId: initialModelId,
    });
  };

  return {
    currentModelId,
    switchHistory,
    handleModelSwitch,
    switchModel,
    resetModel,
  };
}
