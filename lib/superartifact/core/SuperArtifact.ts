/**
 * SuperArtifact Base Class
 *
 * Абстрактный базовый класс для всех типов артефактов
 */

import type { ReactNode } from 'react';
import type {
  ArtifactType,
  ArtifactState,
  StreamDelta,
  ExecutionResult,
  RenderOptions,
  ExportOptions,
  ArtifactCallbacks,
  CollaborationState,
  Version,
  AISuggestion,
  SecuritySettings,
  PerformanceMetrics,
} from './types';

export abstract class SuperArtifact<T extends ArtifactType = ArtifactType> {
  protected state: ArtifactState;
  protected callbacks: ArtifactCallbacks;
  protected collaborationState?: CollaborationState;
  protected versions: Version[] = [];
  protected suggestions: AISuggestion[] = [];
  protected securitySettings: SecuritySettings;
  protected metrics: PerformanceMetrics;
  protected streamBuffer: string[] = [];
  protected isStreaming = false;

  constructor(
    type: T,
    id: string,
    userId: string,
    callbacks: ArtifactCallbacks = {},
  ) {
    this.state = {
      id,
      type,
      title: '',
      content: '',
      version: 1,
      status: 'idle',
      visibility: 'private',
      createdAt: new Date(),
      updatedAt: new Date(),
      userId,
    };

    this.callbacks = callbacks;

    // Настройки безопасности по умолчанию
    this.securitySettings = {
      allowNetworkAccess: false,
      allowFileSystemAccess: false,
      maxExecutionTime: 30000, // 30 секунд
      maxMemoryUsage: 512, // 512 MB
      trustedDomains: ['avrora.click'],
      blockedAPIs: [],
    };

    // Начальные метрики
    this.metrics = {
      renderTime: 0,
      streamingSpeed: 0,
      memoryUsage: 0,
    };
  }

  /**
   * Абстрактные методы, которые должны быть реализованы в подклассах
   */

  // Рендеринг артефакта
  abstract render(options?: RenderOptions): ReactNode;

  // Обработка стриминга
  abstract handleStream(delta: StreamDelta): void;

  // Валидация контента
  abstract validate(content: string): boolean;

  // Получение метаданных типа
  abstract getTypeInfo(): {
    name: string;
    description: string;
    icon: string;
    canExecute: boolean;
    canCollaborate: boolean;
    canExport: boolean;
  };

  /**
   * Общие методы для всех артефактов
   */

  // Начать стриминг
  startStreaming(): void {
    this.isStreaming = true;
    this.state.status = 'streaming';
    this.streamBuffer = [];
    this.metrics.streamingSpeed = Date.now();
  }

  // Завершить стриминг
  endStreaming(): void {
    this.isStreaming = false;
    this.state.status = 'idle';

    // Вычисляем скорость стриминга
    const duration = Date.now() - this.metrics.streamingSpeed;
    const tokens = this.streamBuffer.join('').length;
    this.metrics.streamingSpeed = tokens / (duration / 1000);

    // Объединяем буфер в контент
    if (this.streamBuffer.length > 0) {
      this.state.content = this.streamBuffer.join('');
      this.streamBuffer = [];
    }

    this.state.updatedAt = new Date();
    this.callbacks.onChange?.(this.state.content, this.state.metadata);
  }

  // Обработка дельты стриминга
  processStreamDelta(delta: StreamDelta): void {
    const startTime = performance.now();

    switch (delta.type) {
      case 'content-delta':
        this.streamBuffer.push(delta.content);
        // Обновляем контент для preview каждые 100ms
        if (performance.now() - startTime > 100) {
          this.state.content = this.streamBuffer.join('');
          this.callbacks.onChange?.(this.state.content, this.state.metadata);
        }
        break;

      case 'metadata-delta':
        this.state.metadata = {
          ...this.state.metadata,
          ...delta.content,
        };
        break;

      case 'status-change':
        this.state.status = delta.content;
        break;

      case 'suggestion':
        this.addSuggestion(delta.content);
        break;

      case 'error':
        this.handleError(new Error(delta.content));
        break;

      default:
        // Делегируем специфичную обработку подклассу
        this.handleStream(delta);
    }

    this.metrics.renderTime = performance.now() - startTime;
  }

  // Выполнение (для исполняемых артефактов)
  async execute(): Promise<ExecutionResult> {
    if (!this.getTypeInfo().canExecute) {
      return {
        success: false,
        error: 'This artifact type does not support execution',
      };
    }

    this.state.status = 'executing';
    const startTime = Date.now();

    try {
      // Проверяем ограничения безопасности
      if (!this.checkSecurityConstraints()) {
        throw new Error('Security constraints violated');
      }

      // Делегируем выполнение callback или переопределенному методу
      const result = this.callbacks.onExecute
        ? await this.callbacks.onExecute()
        : await this.executeInternal();

      result.duration = Date.now() - startTime;
      this.state.status = 'idle';

      return result;
    } catch (error) {
      this.state.status = 'error';
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      };
    }
  }

  // Внутреннее выполнение (переопределяется в подклассах)
  protected async executeInternal(): Promise<ExecutionResult> {
    return {
      success: false,
      error: 'Execution not implemented',
    };
  }

  // Экспорт артефакта
  async export(options: ExportOptions): Promise<Blob> {
    if (this.callbacks.onExport) {
      return this.callbacks.onExport(options);
    }

    // Базовый экспорт в JSON
    const data = {
      ...this.state,
      versions: options.includeHistory ? this.versions : undefined,
      metadata: options.includeMetadata ? this.state.metadata : undefined,
    };

    const json = JSON.stringify(data, null, 2);
    return new Blob([json], { type: 'application/json' });
  }

  // Сохранение версии
  saveVersion(message?: string): void {
    if (this.versions.length >= 100) {
      // Удаляем старые версии, оставляя последние 100
      this.versions = this.versions.slice(-99);
    }

    this.versions.push({
      id: `v${this.state.version}`,
      artifactId: this.state.id,
      content: this.state.content,
      metadata: this.state.metadata,
      createdAt: new Date(),
      createdBy: this.state.userId,
      message,
      diff: this.generateDiff(),
    });

    this.state.version++;
  }

  // Восстановление версии
  restoreVersion(versionId: string): boolean {
    const version = this.versions.find((v) => v.id === versionId);
    if (!version) {
      return false;
    }

    this.state.content = version.content;
    this.state.metadata = version.metadata;
    this.state.updatedAt = new Date();
    this.saveVersion(`Restored from ${versionId}`);

    this.callbacks.onChange?.(this.state.content, this.state.metadata);
    return true;
  }

  // Добавление AI предложения
  addSuggestion(suggestion: AISuggestion): void {
    this.suggestions.push(suggestion);
    this.callbacks.onSuggestion?.(suggestion);
  }

  // Применение предложения
  applySuggestion(suggestionId: string): boolean {
    const suggestion = this.suggestions.find((s) => s.id === suggestionId);
    if (!suggestion) {
      return false;
    }

    // Сохраняем текущую версию перед применением
    this.saveVersion(`Applied suggestion: ${suggestion.description}`);

    // Применяем предложение (логика зависит от типа)
    if (suggestion.position) {
      const before = this.state.content.slice(0, suggestion.position.start);
      const after = this.state.content.slice(suggestion.position.end);
      this.state.content = before + suggestion.suggestion + after;
    } else {
      this.state.content = suggestion.suggestion;
    }

    suggestion.accepted = true;
    this.state.updatedAt = new Date();
    this.callbacks.onChange?.(this.state.content, this.state.metadata);

    return true;
  }

  // Проверка ограничений безопасности
  protected checkSecurityConstraints(): boolean {
    // Проверяем размер памяти
    const memoryUsage = this.estimateMemoryUsage();
    if (memoryUsage > this.securitySettings.maxMemoryUsage!) {
      this.handleError(new Error(`Memory limit exceeded: ${memoryUsage}MB`));
      return false;
    }

    return true;
  }

  // Оценка использования памяти
  protected estimateMemoryUsage(): number {
    // Грубая оценка в MB
    const contentSize = new Blob([this.state.content]).size / (1024 * 1024);
    const metadataSize =
      new Blob([JSON.stringify(this.state.metadata)]).size / (1024 * 1024);
    const versionsSize =
      new Blob([JSON.stringify(this.versions)]).size / (1024 * 1024);

    return contentSize + metadataSize + versionsSize;
  }

  // Генерация diff между версиями
  protected generateDiff(): string {
    if (this.versions.length === 0) {
      return '';
    }

    const lastVersion = this.versions[this.versions.length - 1];
    // Здесь можно использовать библиотеку для diff, например diff-match-patch
    // Пока возвращаем простое сравнение
    return lastVersion.content === this.state.content
      ? 'No changes'
      : 'Content changed';
  }

  // Обработка ошибок
  protected handleError(error: Error): void {
    console.error(`[SuperArtifact ${this.state.id}]`, error);
    this.state.status = 'error';
    this.callbacks.onError?.(error);
  }

  // Геттеры для состояния
  getId(): string {
    return this.state.id;
  }
  getType(): T {
    return this.state.type as T;
  }
  getTitle(): string {
    return this.state.title;
  }
  getContent(): string {
    return this.state.content;
  }
  getMetadata(): any {
    return this.state.metadata;
  }
  getStatus(): ArtifactState['status'] {
    return this.state.status;
  }
  getVersions(): Version[] {
    return this.versions;
  }
  getSuggestions(): AISuggestion[] {
    return this.suggestions;
  }
  getMetrics(): PerformanceMetrics {
    return this.metrics;
  }

  // Сеттеры
  setTitle(title: string): void {
    this.state.title = title;
    this.state.updatedAt = new Date();
  }

  setContent(content: string): void {
    if (!this.validate(content)) {
      this.handleError(new Error('Invalid content'));
      return;
    }

    this.state.content = content;
    this.state.updatedAt = new Date();
    this.callbacks.onChange?.(content, this.state.metadata);
  }

  setMetadata(metadata: any): void {
    this.state.metadata = metadata;
    this.state.updatedAt = new Date();
  }

  setVisibility(visibility: ArtifactState['visibility']): void {
    this.state.visibility = visibility;
    this.state.updatedAt = new Date();
  }

  // Очистка ресурсов
  dispose(): void {
    // Очищаем буферы
    this.streamBuffer = [];
    this.suggestions = [];

    // Отключаем коллаборацию если активна
    if (this.collaborationState?.yDoc) {
      // Здесь нужно правильно закрыть Yjs соединение
      this.collaborationState = undefined;
    }
  }
}
