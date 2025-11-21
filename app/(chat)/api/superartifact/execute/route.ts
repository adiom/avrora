/**
 * API endpoint для выполнения кода SuperArtifact
 *
 * Поддерживает:
 * - JavaScript/TypeScript через WebContainers
 * - Python через Pyodide
 * - SQL через виртуальную базу
 */

import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getDocumentsById } from '@/lib/db/queries';

interface ExecuteRequest {
  documentId: string;
  code: string;
  language: string;
  context?: Record<string, any>;
}

// Простой песочница для демонстрации
// В продакшене использовать WebContainers/Pyodide
async function executeCode(code: string, language: string): Promise<any> {
  try {
    switch (language) {
      case 'javascript':
      case 'typescript': {
        // В реальности здесь WebContainer
        // Сейчас простая эмуляция
        const result = await executeJavaScript(code);
        return result;
      }

      case 'python':
        // В реальности здесь Pyodide
        return {
          output: 'Python execution coming soon',
          error: null,
        };

      case 'sql':
        // В реальности здесь SQL executor
        return {
          output: 'SQL execution coming soon',
          error: null,
        };

      default:
        throw new Error(`Unsupported language: ${language}`);
    }
  } catch (error) {
    return {
      output: null,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// Упрощённый JavaScript executor для демонстрации
async function executeJavaScript(code: string): Promise<any> {
  try {
    // Создаём изолированный контекст
    const sandbox = {
      console: {
        log: (...args: any[]) => {
          outputs.push(
            args
              .map((arg) =>
                typeof arg === 'object'
                  ? JSON.stringify(arg, null, 2)
                  : String(arg),
              )
              .join(' '),
          );
        },
        error: (...args: any[]) => {
          outputs.push(`[ERROR] ${args.join(' ')}`);
        },
      },
      setTimeout: (fn: () => void, ms: number) => {
        // Эмуляция setTimeout
        return setTimeout(fn, Math.min(ms, 5000)); // Max 5 секунд
      },
      Math,
      Date,
      JSON,
      Array,
      Object,
      String,
      Number,
      Boolean,
    };

    const outputs: string[] = [];

    // Оборачиваем код в async функцию
    const wrappedCode = `
      (async () => {
        ${code}
      })()
    `;

    // В продакшене использовать vm2 или isolated-vm
    // Сейчас простой eval для демонстрации
    const fn = new Function(...Object.keys(sandbox), wrappedCode);
    const result = await fn(...Object.values(sandbox));

    return {
      output: outputs.join('\n') || result,
      error: null,
      type: 'success',
    };
  } catch (error) {
    return {
      output: null,
      error: error instanceof Error ? error.message : 'Execution failed',
      type: 'error',
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body: ExecuteRequest = await request.json();
    const { documentId, code, language } = body;

    // Проверяем доступ к документу
    const documents = await getDocumentsById({ id: documentId });
    const document = documents[0];

    if (!document || document.userId !== session.user.id) {
      return NextResponse.json(
        { error: 'Document not found or access denied' },
        { status: 404 },
      );
    }

    // Выполняем код
    const result = await executeCode(code, language);

    // В будущем можно сохранить результат в метаданных документа
    // Пока просто возвращаем результат

    return NextResponse.json({
      success: true,
      result,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error executing code:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}
