/**
 * StreamManager
 *
 * Управляет стримингом контента с поддержкой speculative decoding
 * и оптимизацией производительности
 */

import type { StreamDelta } from './types';

interface StreamConfig {
  // Размер чанка для батчинга (по умолчанию 10 символов)
  chunkSize?: number;
  // Задержка между обновлениями UI (по умолчанию 50ms)
  throttleMs?: number;
  // Включить speculative decoding
  enableSpeculation?: boolean;
  // Максимальный размер буфера
  maxBufferSize?: number;
  // Callback для обработки дельт
  onDelta?: (delta: StreamDelta) => void;
  // Callback для обработки ошибок
  onError?: (error: Error) => void;
}

interface SpeculativeToken {
  token: string;
  confidence: number;
  alternatives?: string[];
}

export class StreamManager {
  private config: Required<StreamConfig>;
  private buffer: string[] = [];
  private speculativeBuffer: SpeculativeToken[] = [];
  private lastUpdate = 0;
  private isStreaming = false;
  private throttleTimer?: NodeJS.Timeout;
  private metrics = {
    totalTokens: 0,
    speculatedTokens: 0,
    correctSpeculations: 0,
    streamStartTime: 0,
    tokensPerSecond: 0,
  };

  constructor(config: StreamConfig = {}) {
    this.config = {
      chunkSize: config.chunkSize ?? 10,
      throttleMs: config.throttleMs ?? 50,
      enableSpeculation: config.enableSpeculation ?? true,
      maxBufferSize: config.maxBufferSize ?? 10000,
      onDelta: config.onDelta ?? (() => {}),
      onError: config.onError ?? ((e) => console.error('[StreamManager]', e)),
    };
  }

  /**
   * Начать новый стрим
   */
  start(): void {
    this.isStreaming = true;
    this.buffer = [];
    this.speculativeBuffer = [];
    this.metrics.streamStartTime = Date.now();
    this.metrics.totalTokens = 0;
    this.metrics.speculatedTokens = 0;
    this.metrics.correctSpeculations = 0;

    this.sendDelta({
      type: 'status-change',
      content: 'streaming',
      timestamp: Date.now(),
    });
  }

  /**
   * Добавить токен в стрим
   */
  addToken(token: string): void {
    if (!this.isStreaming) {
      this.config.onError(new Error('Cannot add token: stream not started'));
      return;
    }

    this.metrics.totalTokens++;

    // Проверяем спекулятивный буфер
    if (this.config.enableSpeculation && this.speculativeBuffer.length > 0) {
      const speculation = this.speculativeBuffer.shift();
      if (speculation?.token === token) {
        this.metrics.correctSpeculations++;
      }
    }

    // Добавляем в буфер
    this.buffer.push(token);

    // Проверяем размер буфера
    if (this.buffer.length > this.config.maxBufferSize) {
      this.flush();
    }

    // Спекулируем следующие токены
    if (this.config.enableSpeculation) {
      this.speculateNext(token);
    }

    // Отправляем обновление с throttle
    this.scheduleUpdate();
  }

  /**
   * Добавить массив токенов (batch)
   */
  addTokens(tokens: string[]): void {
    tokens.forEach(token => this.addToken(token));
  }

  /**
   * Speculative decoding - предсказываем следующие токены
   */
  private speculateNext(currentToken: string): void {
    // Простая эвристика для демонстрации
    // В реальности здесь должна быть более сложная логика

    const speculations: SpeculativeToken[] = [];

    // Спекулируем на основе текущего контекста
    const context = this.buffer.slice(-10).join('');

    // Если видим начало функции, спекулируем стандартный паттерн
    if (context.includes('function') || context.includes('const')) {
      speculations.push(
        { token: ' ', confidence: 0.9 },
        { token: '(', confidence: 0.7 },
        { token: ')', confidence: 0.7 }
      );
    }

    // Если видим открывающую скобку, спекулируем закрывающую
    if (currentToken === '(') {
      speculations.push({ token: ')', confidence: 0.8 });
    } else if (currentToken === '{') {
      speculations.push({ token: '}', confidence: 0.8 });
    } else if (currentToken === '[') {
      speculations.push({ token: ']', confidence: 0.8 });
    } else if (currentToken === '"') {
      speculations.push({ token: '"', confidence: 0.8 });
    }

    // Добавляем спекуляции в буфер
    this.speculativeBuffer.push(...speculations);
    this.metrics.speculatedTokens += speculations.length;
  }

  /**
   * Планировать обновление UI с throttling
   */
  private scheduleUpdate(): void {
    const now = Date.now();
    const timeSinceLastUpdate = now - this.lastUpdate;

    if (timeSinceLastUpdate >= this.config.throttleMs) {
      // Достаточно времени прошло, обновляем сразу
      this.sendUpdate();
    } else {
      // Планируем обновление
      if (this.throttleTimer) {
        clearTimeout(this.throttleTimer);
      }

      const delay = this.config.throttleMs - timeSinceLastUpdate;
      this.throttleTimer = setTimeout(() => this.sendUpdate(), delay);
    }
  }

  /**
   * Отправить обновление контента
   */
  private sendUpdate(): void {
    if (this.buffer.length === 0) return;

    // Собираем чанк для отправки
    const chunk = this.buffer.slice(0, this.config.chunkSize).join('');
    this.buffer = this.buffer.slice(this.config.chunkSize);

    this.sendDelta({
      type: 'content-delta',
      content: chunk,
      timestamp: Date.now(),
    });

    this.lastUpdate = Date.now();

    // Вычисляем скорость стриминга
    const duration = (Date.now() - this.metrics.streamStartTime) / 1000;
    this.metrics.tokensPerSecond = this.metrics.totalTokens / duration;
  }

  /**
   * Отправить дельту
   */
  private sendDelta(delta: StreamDelta): void {
    try {
      this.config.onDelta(delta);
    } catch (error) {
      this.config.onError(error as Error);
    }
  }

  /**
   * Сбросить весь буфер
   */
  flush(): void {
    if (this.throttleTimer) {
      clearTimeout(this.throttleTimer);
      this.throttleTimer = undefined;
    }

    if (this.buffer.length > 0) {
      const content = this.buffer.join('');
      this.buffer = [];

      this.sendDelta({
        type: 'content-delta',
        content,
        timestamp: Date.now(),
      });
    }
  }

  /**
   * Завершить стрим
   */
  end(): void {
    if (!this.isStreaming) return;

    // Сбрасываем оставшийся контент
    this.flush();

    this.isStreaming = false;

    // Отправляем финальную дельту с метриками
    this.sendDelta({
      type: 'status-change',
      content: 'idle',
      timestamp: Date.now(),
    });

    // Логируем метрики
    const accuracy = this.metrics.speculatedTokens > 0
      ? (this.metrics.correctSpeculations / this.metrics.speculatedTokens) * 100
      : 0;

    console.log('[StreamManager] Metrics:', {
      totalTokens: this.metrics.totalTokens,
      tokensPerSecond: Math.round(this.metrics.tokensPerSecond),
      speculationAccuracy: `${accuracy.toFixed(1)}%`,
      speculatedTokens: this.metrics.speculatedTokens,
      correctSpeculations: this.metrics.correctSpeculations,
    });
  }

  /**
   * Отправить ошибку
   */
  error(error: Error | string): void {
    const errorMessage = typeof error === 'string' ? error : error.message;

    this.sendDelta({
      type: 'error',
      content: errorMessage,
      timestamp: Date.now(),
    });

    this.end();
  }

  /**
   * Добавить метаданные
   */
  addMetadata(metadata: Record<string, any>): void {
    this.sendDelta({
      type: 'metadata-delta',
      content: metadata,
      timestamp: Date.now(),
    });
  }

  /**
   * Добавить предложение
   */
  addSuggestion(suggestion: any): void {
    this.sendDelta({
      type: 'suggestion',
      content: suggestion,
      timestamp: Date.now(),
    });
  }

  /**
   * Получить метрики
   */
  getMetrics() {
    return {
      ...this.metrics,
      bufferSize: this.buffer.length,
      speculativeBufferSize: this.speculativeBuffer.length,
      isStreaming: this.isStreaming,
    };
  }

  /**
   * Очистить ресурсы
   */
  dispose(): void {
    if (this.throttleTimer) {
      clearTimeout(this.throttleTimer);
      this.throttleTimer = undefined;
    }

    this.buffer = [];
    this.speculativeBuffer = [];
    this.isStreaming = false;
  }
}

/**
 * Улучшенный менеджер с поддержкой WebSocket стриминга
 */
export class WebSocketStreamManager extends StreamManager {
  private ws?: WebSocket;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  constructor(
    wsUrl: string,
    config: StreamConfig = {}
  ) {
    super(config);
    this.connect(wsUrl);
  }

  private connect(url: string): void {
    try {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        console.log('[WebSocketStreamManager] Connected');
        this.reconnectAttempts = 0;
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'token') {
            this.addToken(data.content);
          } else if (data.type === 'tokens') {
            this.addTokens(data.content);
          } else if (data.type === 'end') {
            this.end();
          } else if (data.type === 'error') {
            this.error(data.content);
          }
        } catch (error) {
          console.error('[WebSocketStreamManager] Parse error:', error);
        }
      };

      this.ws.onerror = (error) => {
        console.error('[WebSocketStreamManager] Error:', error);
      };

      this.ws.onclose = () => {
        console.log('[WebSocketStreamManager] Disconnected');
        this.tryReconnect(url);
      };
    } catch (error) {
      console.error('[WebSocketStreamManager] Connection failed:', error);
      this.tryReconnect(url);
    }
  }

  private tryReconnect(url: string): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.error(new Error('Max reconnection attempts reached'));
      return;
    }

    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);

    console.log(`[WebSocketStreamManager] Reconnecting in ${delay}ms...`);
    setTimeout(() => this.connect(url), delay);
  }

  dispose(): void {
    super.dispose();
    if (this.ws) {
      this.ws.close();
      this.ws = undefined;
    }
  }
}