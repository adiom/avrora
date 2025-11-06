'use client';

/**
 * TextArtifact
 *
 * Артефакт для работы с текстовым контентом
 * Использует TipTap для rich text editing
 */

import { SuperArtifact } from '../core/SuperArtifact';
import type { StreamDelta, RenderOptions } from '../core/types';
import dynamic from 'next/dynamic';
import { Suspense, lazy } from 'react';

// Динамически загружаем тяжелый редактор
const TextEditor = lazy(() => import('../components/TextEditor'));

export class TextArtifact extends SuperArtifact<'text'> {
  private wordCount = 0;
  private characterCount = 0;
  private readingTime = 0;

  constructor(id: string, userId: string, callbacks = {}) {
    super('text', id, userId, callbacks);
  }

  getTypeInfo() {
    return {
      name: 'Текст',
      description: 'Rich text документы с форматированием',
      icon: '📝',
      canExecute: false,
      canCollaborate: true,
      canExport: true,
    };
  }

  handleStream(delta: StreamDelta): void {
    // Специфичная обработка для текста
    if (delta.type === 'content-delta') {
      // Обновляем статистику
      this.updateStatistics();
    }
  }

  validate(content: string): boolean {
    // Проверяем, что контент не слишком большой
    if (content.length > 1000000) {
      // 1MB лимит
      return false;
    }
    return true;
  }

  render(options: RenderOptions = { mode: 'view' }) {
    return (
      <Suspense fallback={<TextArtifactSkeleton />}>
        <TextEditor
          content={this.state.content}
          metadata={this.state.metadata}
          readOnly={options.readOnly || options.mode === 'view'}
          theme={options.theme}
          onChange={(content) => this.setContent(content)}
          onSave={() => this.callbacks.onSave?.()}
          statistics={{
            words: this.wordCount,
            characters: this.characterCount,
            readingTime: this.readingTime,
          }}
          suggestions={this.suggestions}
          onApplySuggestion={(id) => this.applySuggestion(id)}
        />
      </Suspense>
    );
  }

  private updateStatistics(): void {
    const text = this.state.content;
    this.wordCount = text.split(/\s+/).filter(Boolean).length;
    this.characterCount = text.length;
    this.readingTime = Math.ceil(this.wordCount / 200); // 200 слов в минуту
  }

  // Экспорт в различные форматы
  async export(options: { format: string }) {
    const { format } = options;

    switch (format) {
      case 'md':
        return new Blob([this.state.content], { type: 'text/markdown' });

      case 'html':
        // Конвертируем markdown в HTML
        const html = await this.convertToHTML();
        return new Blob([html], { type: 'text/html' });

      case 'pdf':
        // Здесь нужна библиотека для PDF
        throw new Error('PDF export not implemented yet');

      case 'docx':
        // Здесь нужна библиотека для DOCX
        throw new Error('DOCX export not implemented yet');

      default:
        return new Blob([this.state.content], { type: 'text/plain' });
    }
  }

  private async convertToHTML(): Promise<string> {
    // Простая конвертация, в реальности нужен полноценный парсер
    let html = this.state.content;

    // Заголовки
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');

    // Жирный и курсив
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

    // Параграфы
    html = html.replace(/\n\n/g, '</p><p>');
    html = `<p>${html}</p>`;

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${this.state.title}</title>
  <style>
    body { font-family: -apple-system, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
    h1, h2, h3 { margin-top: 1.5em; }
    p { line-height: 1.6; }
  </style>
</head>
<body>
  ${html}
</body>
</html>`;
  }
}

// Скелетон для загрузки
function TextArtifactSkeleton() {
  return (
    <div className="animate-pulse p-8">
      <div className="h-8 bg-gray-200 rounded w-3/4 mb-4" />
      <div className="space-y-3">
        <div className="h-4 bg-gray-200 rounded" />
        <div className="h-4 bg-gray-200 rounded" />
        <div className="h-4 bg-gray-200 rounded w-5/6" />
      </div>
    </div>
  );
}