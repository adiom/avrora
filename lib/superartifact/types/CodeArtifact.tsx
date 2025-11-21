'use client';

/**
 * CodeArtifact
 *
 * Артефакт для работы с кодом
 * Использует CodeMirror 6 для редактирования и WebContainers для выполнения
 */

import { SuperArtifact } from '../core/SuperArtifact';
import type {
  StreamDelta,
  RenderOptions,
  ExecutionResult,
} from '../core/types';
import { Suspense, lazy } from 'react';

// Динамически загружаем редактор
const CodeEditor = lazy(() => import('../components/CodeEditor'));

export interface CodeMetadata {
  language: string;
  fileName?: string;
  dependencies?: Record<string, string>;
  entryPoint?: string;
  framework?: 'react' | 'vue' | 'vanilla' | 'node';
}

export class CodeArtifact extends SuperArtifact<'code'> {
  private executionEnvironment?: 'webcontainer' | 'pyodide' | 'server';
  private webContainerInstance?: any;
  private pyodideInstance?: any;

  constructor(id: string, userId: string, callbacks = {}) {
    super('code', id, userId, callbacks);
    this.state.metadata = {
      language: 'javascript',
      framework: 'vanilla',
    } as CodeMetadata;
  }

  getTypeInfo() {
    return {
      name: 'Код',
      description: 'Исполняемый код с подсветкой синтаксиса',
      icon: '💻',
      canExecute: true,
      canCollaborate: true,
      canExport: true,
    };
  }

  handleStream(delta: StreamDelta): void {
    // Определяем язык по первым токенам
    if (delta.type === 'content-delta' && !this.state.metadata?.language) {
      this.detectLanguage(delta.content);
    }

    // Обрабатываем метаданные для зависимостей
    if (delta.type === 'metadata-delta' && delta.content.dependencies) {
      this.updateDependencies(delta.content.dependencies);
    }
  }

  validate(content: string): boolean {
    // Базовая валидация синтаксиса
    const metadata = this.state.metadata as CodeMetadata;

    if (
      metadata.language === 'javascript' ||
      metadata.language === 'typescript'
    ) {
      try {
        // Простая проверка на парные скобки
        let depth = 0;
        for (const char of content) {
          if (char === '{' || char === '(' || char === '[') {
            depth++;
          }
          if (char === '}' || char === ')' || char === ']') {
            depth--;
          }
          if (depth < 0) {
            return false;
          }
        }
        return depth === 0;
      } catch {
        return false;
      }
    }

    return true;
  }

  render(options: RenderOptions = { mode: 'edit' }) {
    const metadata = this.state.metadata as CodeMetadata;

    return (
      <Suspense fallback={<CodeArtifactSkeleton />}>
        <div className="flex flex-col h-full">
          <CodeEditor
            content={this.state.content}
            language={metadata.language}
            fileName={metadata.fileName}
            readOnly={options.readOnly || options.mode === 'view'}
            theme={options.theme}
            showLineNumbers={options.showLineNumbers !== false}
            onChange={(content) => this.setContent(content)}
            onRun={() => this.execute()}
            onLanguageChange={(lang) => this.setLanguage(lang)}
            suggestions={this.suggestions}
            executionResult={this.state.metadata?.lastExecution}
          />
          {options.mode === 'execute' && (
            <ExecutionPanel
              result={this.state.metadata?.lastExecution}
              isExecuting={this.state.status === 'executing'}
            />
          )}
        </div>
      </Suspense>
    );
  }

  private detectLanguage(content: string): void {
    // Простое определение языка по контенту
    if (content.includes('import React') || content.includes('jsx')) {
      this.setLanguage('jsx');
    } else if (content.includes('import') || content.includes('export')) {
      this.setLanguage('javascript');
    } else if (content.includes('def ') || content.includes('import numpy')) {
      this.setLanguage('python');
    } else if (content.includes('fn main') || content.includes('use std')) {
      this.setLanguage('rust');
    }
  }

  private setLanguage(language: string): void {
    this.state.metadata = {
      ...this.state.metadata,
      language,
    } as CodeMetadata;

    // Определяем окружение выполнения
    if (['javascript', 'typescript', 'jsx', 'tsx'].includes(language)) {
      this.executionEnvironment = 'webcontainer';
    } else if (language === 'python') {
      this.executionEnvironment = 'pyodide';
    } else {
      this.executionEnvironment = 'server';
    }
  }

  private updateDependencies(deps: Record<string, string>): void {
    const metadata = this.state.metadata as CodeMetadata;
    metadata.dependencies = { ...metadata.dependencies, ...deps };
  }

  // Выполнение кода
  protected async executeInternal(): Promise<ExecutionResult> {
    const metadata = this.state.metadata as CodeMetadata;

    switch (this.executionEnvironment) {
      case 'webcontainer':
        return this.executeInWebContainer();

      case 'pyodide':
        return this.executeInPyodide();

      case 'server':
        return this.executeOnServer();

      default:
        return {
          success: false,
          error: `Execution not supported for ${metadata.language}`,
        };
    }
  }

  private async executeInWebContainer(): Promise<ExecutionResult> {
    try {
      // Lazy load WebContainer
      if (!this.webContainerInstance) {
        const { WebContainer } = await import('@webcontainer/api');
        this.webContainerInstance = await WebContainer.boot();
      }

      const metadata = this.state.metadata as CodeMetadata;
      const fileName = metadata.fileName || 'index.js';

      // Создаём файлы
      await this.webContainerInstance.fs.writeFile(
        fileName,
        this.state.content,
      );

      // Создаём package.json если есть зависимости
      if (metadata.dependencies) {
        const packageJson = {
          name: 'artifact-execution',
          type: 'module',
          dependencies: metadata.dependencies,
        };
        await this.webContainerInstance.fs.writeFile(
          'package.json',
          JSON.stringify(packageJson, null, 2),
        );

        // Устанавливаем зависимости
        const installProcess = await this.webContainerInstance.spawn('npm', [
          'install',
        ]);
        const installExitCode = await installProcess.exit;
        if (installExitCode !== 0) {
          throw new Error('Failed to install dependencies');
        }
      }

      // Запускаем код
      const process = await this.webContainerInstance.spawn('node', [fileName]);

      let output = '';
      let error = '';

      process.output.pipeTo(
        new WritableStream({
          write(data) {
            output += data;
          },
        }),
      );

      process.error.pipeTo(
        new WritableStream({
          write(data) {
            error += data;
          },
        }),
      );

      const exitCode = await process.exit;

      const result: ExecutionResult = {
        success: exitCode === 0,
        output: output || undefined,
        error: error || undefined,
      };

      // Сохраняем результат
      this.state.metadata = {
        ...this.state.metadata,
        lastExecution: result,
      };

      return result;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Execution failed',
      };
    }
  }

  private async executeInPyodide(): Promise<ExecutionResult> {
    try {
      // Lazy load Pyodide
      if (!this.pyodideInstance) {
        const pyodideModule = await import('pyodide');
        this.pyodideInstance = await pyodideModule.loadPyodide({
          indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.24.1/full/',
        });
      }

      // Перенаправляем stdout
      this.pyodideInstance.runPython(`
import sys
from io import StringIO
sys.stdout = StringIO()
      `);

      // Выполняем код
      await this.pyodideInstance.runPythonAsync(this.state.content);

      // Получаем вывод
      const output = this.pyodideInstance.runPython('sys.stdout.getvalue()');

      const result: ExecutionResult = {
        success: true,
        output,
      };

      this.state.metadata = {
        ...this.state.metadata,
        lastExecution: result,
      };

      return result;
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Python execution failed',
      };
    }
  }

  private async executeOnServer(): Promise<ExecutionResult> {
    // Отправляем на сервер для выполнения через Judge0 или другой сервис
    try {
      const response = await fetch('/api/superartifact/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: this.state.content,
          language: (this.state.metadata as CodeMetadata).language,
        }),
      });

      if (!response.ok) {
        throw new Error(`Server execution failed: ${response.statusText}`);
      }

      const result = await response.json();
      this.state.metadata = {
        ...this.state.metadata,
        lastExecution: result,
      };

      return result;
    } catch (error) {
      return {
        success: false,
        error:
          error instanceof Error ? error.message : 'Server execution failed',
      };
    }
  }

  // Экспорт в различные форматы
  async export(options: { format: string }) {
    const { format } = options;
    const metadata = this.state.metadata as CodeMetadata;

    switch (format) {
      case 'raw':
        return new Blob([this.state.content], { type: 'text/plain' });

      case 'html': {
        // HTML с подсветкой синтаксиса
        const html = await this.generateHTMLWithHighlighting();
        return new Blob([html], { type: 'text/html' });
      }

      case 'project':
        // Zip архив с проектом
        return this.generateProjectArchive();

      default:
        return new Blob([this.state.content], {
          type: `text/x-${metadata.language}`,
        });
    }
  }

  private async generateHTMLWithHighlighting(): Promise<string> {
    const metadata = this.state.metadata as CodeMetadata;
    // Здесь нужна библиотека для подсветки, например Prism
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${this.state.title || 'Code'}</title>
  <link href="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism-tomorrow.min.css" rel="stylesheet" />
</head>
<body>
  <pre><code class="language-${metadata.language}">${this.escapeHtml(
    this.state.content,
  )}</code></pre>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/prism.min.js"></script>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/components/prism-${metadata.language}.min.js"></script>
</body>
</html>`;
  }

  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return text.replace(/[&<>"']/g, (m) => map[m]);
  }

  private async generateProjectArchive(): Promise<Blob> {
    // Здесь нужна библиотека для создания zip, например JSZip
    throw new Error('Project export not implemented yet');
  }

  dispose(): void {
    super.dispose();
    // Очищаем окружения выполнения
    if (this.webContainerInstance) {
      this.webContainerInstance.teardown();
      this.webContainerInstance = undefined;
    }
    if (this.pyodideInstance) {
      this.pyodideInstance = undefined;
    }
  }
}

// Скелетон для загрузки
function CodeArtifactSkeleton() {
  return (
    <div className="animate-pulse p-4 bg-gray-900">
      <div className="flex space-x-2 mb-4">
        <div className="h-8 bg-gray-700 rounded w-24" />
        <div className="h-8 bg-gray-700 rounded w-32" />
      </div>
      <div className="space-y-2">
        {[...Array(10)].map((_, i) => (
          <div key={i} className="flex space-x-2">
            <div className="h-5 bg-gray-800 rounded w-12" />
            <div
              className="h-5 bg-gray-700 rounded flex-1"
              style={{ width: `${60 + Math.random() * 40}%` }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// Панель выполнения
function ExecutionPanel({ result, isExecuting }: any) {
  return (
    <div className="border-t bg-gray-50 dark:bg-gray-900 p-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="font-semibold">Вывод</h3>
        {isExecuting && (
          <span className="text-sm text-blue-500">Выполняется...</span>
        )}
      </div>
      {result && (
        <div className="font-mono text-sm">
          {result.output && (
            <pre className="bg-black text-green-400 p-3 rounded overflow-auto">
              {result.output}
            </pre>
          )}
          {result.error && (
            <pre className="bg-red-50 text-red-600 p-3 rounded overflow-auto mt-2">
              {result.error}
            </pre>
          )}
        </div>
      )}
    </div>
  );
}
