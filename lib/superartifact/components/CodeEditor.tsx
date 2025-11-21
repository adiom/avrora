'use client';

/**
 * CodeEditor Component
 *
 * Редактор кода на основе CodeMirror 6
 * Поддерживает множество языков, темы, AI suggestions
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState, Compartment } from '@codemirror/state';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { rust } from '@codemirror/lang-rust';
import { cpp } from '@codemirror/lang-cpp';
import { java } from '@codemirror/lang-java';
import { php } from '@codemirror/lang-php';
import { markdown } from '@codemirror/lang-markdown';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { json } from '@codemirror/lang-json';
import { sql } from '@codemirror/lang-sql';
import { xml } from '@codemirror/lang-xml';
import { oneDark } from '@codemirror/theme-one-dark';
import {
  autocompletion,
  type CompletionContext,
  type CompletionResult,
  acceptCompletion,
} from '@codemirror/autocomplete';
import {
  lineNumbers,
  highlightActiveLineGutter,
  highlightSpecialChars,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor,
  highlightActiveLine,
  keymap,
} from '@codemirror/view';
import { defaultKeymap, indentWithTab } from '@codemirror/commands';
import { linter, type Diagnostic } from '@codemirror/lint';
import type { AISuggestion } from '../core/types';

interface CodeEditorProps {
  content: string;
  language: string;
  fileName?: string;
  readOnly?: boolean;
  theme?: 'light' | 'dark' | 'auto';
  showLineNumbers?: boolean;
  onChange?: (content: string) => void;
  onRun?: () => void;
  onLanguageChange?: (language: string) => void;
  suggestions?: AISuggestion[];
  executionResult?: any;
}

// Маппинг языков на расширения CodeMirror
const languageExtensions: Record<string, any> = {
  javascript: javascript(),
  typescript: javascript({ typescript: true }),
  jsx: javascript({ jsx: true }),
  tsx: javascript({ jsx: true, typescript: true }),
  python: python(),
  rust: rust(),
  cpp: cpp(),
  java: java(),
  php: php(),
  markdown: markdown(),
  html: html(),
  css: css(),
  json: json(),
  sql: sql(),
  xml: xml(),
};

export default function CodeEditor({
  content,
  language,
  fileName,
  readOnly = false,
  theme = 'dark',
  showLineNumbers = true,
  onChange,
  onRun,
  onLanguageChange,
  suggestions = [],
  executionResult,
}: CodeEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView>();
  const themeCompartment = useRef(new Compartment());
  const languageCompartment = useRef(new Compartment());
  const readOnlyCompartment = useRef(new Compartment());
  const [selectedLanguage, setSelectedLanguage] = useState(language);

  // AI автодополнение
  const aiCompletions = useCallback(
    async (context: CompletionContext): Promise<CompletionResult | null> => {
      // Получаем контекст вокруг курсора
      const word = context.matchBefore(/\w*/);
      if (!word || word.from === word.to || word.text.length < 2) {
        return null;
      }

      // Фильтруем предложения по позиции
      const relevantSuggestions = suggestions.filter((s) => {
        if (!s.position) {
          return true;
        }
        return s.position.start <= context.pos && s.position.end >= context.pos;
      });

      if (relevantSuggestions.length === 0) {
        return null;
      }

      return {
        from: word.from,
        options: relevantSuggestions.map((s) => ({
          label: s.description,
          type: 'ai',
          detail: `AI: ${Math.round(s.confidence * 100)}% уверенность`,
          apply: s.suggestion,
        })),
      };
    },
    [suggestions],
  );

  // Линтер для обнаружения ошибок
  const codeLinter = useCallback((view: EditorView): Diagnostic[] => {
    const diagnostics: Diagnostic[] = [];

    // Простая проверка на несбалансированные скобки
    const text = view.state.doc.toString();
    const brackets: Record<string, string> = {
      '(': ')',
      '[': ']',
      '{': '}',
    };
    const stack: string[] = [];

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (Object.keys(brackets).includes(char)) {
        stack.push(char);
      } else if (Object.values(brackets).includes(char)) {
        const expected = brackets[stack.pop() || ''];
        if (expected !== char) {
          diagnostics.push({
            from: i,
            to: i + 1,
            severity: 'error',
            message: `Несбалансированная скобка: ожидалась '${expected}', найдена '${char}'`,
          });
        }
      }
    }

    if (stack.length > 0) {
      diagnostics.push({
        from: text.length,
        to: text.length,
        severity: 'error',
        message: `Незакрытые скобки: ${stack.map((b) => brackets[b]).join(', ')}`,
      });
    }

    return diagnostics;
  }, []);

  // Создаём и обновляем редактор
  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const startState = EditorState.create({
      doc: content,
      extensions: [
        basicSetup,
        showLineNumbers ? lineNumbers() : [],
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        drawSelection(),
        dropCursor(),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        keymap.of([
          ...defaultKeymap,
          indentWithTab,
          {
            key: 'Mod-Enter',
            run: () => {
              onRun?.();
              return true;
            },
          },
          {
            key: 'Tab',
            run: acceptCompletion,
          },
        ]),
        languageCompartment.current.of(languageExtensions[language] || []),
        themeCompartment.current.of(theme === 'dark' ? oneDark : []),
        readOnlyCompartment.current.of(EditorState.readOnly.of(readOnly)),
        autocompletion({ override: [aiCompletions] }),
        linter(codeLinter),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && onChange) {
            onChange(update.state.doc.toString());
          }
        }),
        EditorView.theme({
          '&': {
            fontSize: '14px',
            fontFamily: 'JetBrains Mono, monospace',
          },
          '.cm-content': {
            padding: '12px',
          },
          '.cm-completionLabel': {
            fontSize: '13px',
          },
          '.cm-tooltip.cm-tooltip-autocomplete': {
            '& > ul': {
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: '13px',
            },
          },
        }),
      ],
    });

    const view = new EditorView({
      state: startState,
      parent: containerRef.current,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
    };
  }, []); // Создаём редактор только один раз

  // Обновляем контент
  useEffect(() => {
    if (viewRef.current) {
      const currentContent = viewRef.current.state.doc.toString();
      if (currentContent !== content) {
        viewRef.current.dispatch({
          changes: {
            from: 0,
            to: currentContent.length,
            insert: content,
          },
        });
      }
    }
  }, [content]);

  // Обновляем язык
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: languageCompartment.current.reconfigure(
          languageExtensions[selectedLanguage] || [],
        ),
      });
    }
  }, [selectedLanguage]);

  // Обновляем тему
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: themeCompartment.current.reconfigure(
          theme === 'dark' ? oneDark : [],
        ),
      });
    }
  }, [theme]);

  // Обновляем readOnly
  useEffect(() => {
    if (viewRef.current) {
      viewRef.current.dispatch({
        effects: readOnlyCompartment.current.reconfigure(
          EditorState.readOnly.of(readOnly),
        ),
      });
    }
  }, [readOnly]);

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const lang = e.target.value;
    setSelectedLanguage(lang);
    onLanguageChange?.(lang);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-2 border-b bg-gray-50 dark:bg-gray-800">
        <div className="flex items-center space-x-3">
          {fileName && (
            <span className="text-sm font-mono text-gray-600 dark:text-gray-300">
              {fileName}
            </span>
          )}
          <select
            value={selectedLanguage}
            onChange={handleLanguageChange}
            className="text-sm px-2 py-1 rounded border bg-white dark:bg-gray-700 dark:text-gray-200"
            disabled={readOnly}
          >
            <option value="javascript">JavaScript</option>
            <option value="typescript">TypeScript</option>
            <option value="jsx">JSX</option>
            <option value="tsx">TSX</option>
            <option value="python">Python</option>
            <option value="rust">Rust</option>
            <option value="cpp">C++</option>
            <option value="java">Java</option>
            <option value="php">PHP</option>
            <option value="html">HTML</option>
            <option value="css">CSS</option>
            <option value="json">JSON</option>
            <option value="sql">SQL</option>
            <option value="xml">XML</option>
            <option value="markdown">Markdown</option>
          </select>
        </div>

        {onRun && !readOnly && (
          <button
            onClick={onRun}
            className="flex items-center space-x-1 px-3 py-1 bg-green-500 hover:bg-green-600 text-white rounded-md text-sm transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>Выполнить</span>
            <kbd className="ml-2 px-1 py-0.5 text-xs bg-green-600 rounded">
              ⌘↵
            </kbd>
          </button>
        )}
      </div>

      {/* Editor */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto"
        style={{ minHeight: '400px' }}
      />

      {/* AI Suggestions Panel */}
      {suggestions.length > 0 && (
        <div className="p-2 border-t bg-blue-50 dark:bg-blue-900/20">
          <div className="flex items-center space-x-2">
            <svg
              className="w-4 h-4 text-blue-500"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z" />
            </svg>
            <span className="text-sm text-blue-700 dark:text-blue-300">
              {suggestions.length} AI предложений доступно. Нажмите Tab для
              автодополнения.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
