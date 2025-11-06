'use client';

/**
 * SuperArtifactViewer Component
 *
 * Клиентский компонент для отображения SuperArtifact
 * Поддерживает все типы артефактов и стриминг
 */

import { useEffect, useState, useCallback } from 'react';
import { StreamDelta, ArtifactState } from '@/lib/superartifact/core/types';
import CodeEditor from '@/lib/superartifact/components/CodeEditor';
import { toast } from 'sonner';

interface SuperArtifactViewerProps {
  documentId?: string;
  initialState?: ArtifactState;
  onStreamDelta?: (delta: StreamDelta) => void;
  editable?: boolean;
}

export default function SuperArtifactViewer({
  documentId,
  initialState,
  onStreamDelta,
  editable = false,
}: SuperArtifactViewerProps) {
  const [state, setState] = useState<ArtifactState>(
    initialState || {
      id: '',
      type: 'text',
      title: 'Новый артефакт',
      content: '',
      language: 'javascript',
      metadata: {},
      visibility: 'private',
      createdAt: new Date(),
      updatedAt: new Date(),
    }
  );

  const [isExecuting, setIsExecuting] = useState(false);
  const [executionResult, setExecutionResult] = useState<any>(null);
  const [suggestions, setSuggestions] = useState<any[]>([]);

  // Загружаем артефакт если есть documentId
  useEffect(() => {
    if (documentId && !initialState) {
      fetch(`/api/superartifact/${documentId}`)
        .then((res) => res.json())
        .then((data) => {
          setState({
            id: data.id,
            type: data.type,
            title: data.title,
            content: data.content,
            language: data.language || 'javascript',
            metadata: data.metadata || {},
            visibility: data.visibility,
            createdAt: new Date(data.createdAt),
            updatedAt: new Date(data.updatedAt),
          });
          setSuggestions(data.metadata?.suggestions || []);
        })
        .catch((err) => {
          console.error('Error loading artifact:', err);
          toast.error('Не удалось загрузить артефакт');
        });
    }
  }, [documentId, initialState]);

  // Обработка стриминга
  useEffect(() => {
    if (onStreamDelta) {
      const handleDelta = (delta: StreamDelta) => {
        switch (delta.type) {
          case 'content':
            setState((prev) => ({
              ...prev,
              content: prev.content + delta.content,
            }));
            break;

          case 'replace':
            setState((prev) => ({
              ...prev,
              content: delta.content,
            }));
            break;

          case 'metadata':
            setState((prev) => ({
              ...prev,
              metadata: { ...prev.metadata, ...delta.metadata },
            }));
            break;

          case 'suggestion':
            setSuggestions((prev) => [...prev, delta.suggestion]);
            break;

          case 'title':
            setState((prev) => ({
              ...prev,
              title: delta.title || prev.title,
            }));
            break;

          case 'complete':
            toast.success('Артефакт создан успешно');
            break;

          case 'error':
            toast.error(`Ошибка: ${delta.error}`);
            break;
        }
      };

      // Подписываемся на дельты
      onStreamDelta(handleDelta);
    }
  }, [onStreamDelta]);

  // Выполнение кода
  const handleExecute = useCallback(async () => {
    if (state.type !== 'code' || !state.id) return;

    setIsExecuting(true);
    try {
      const response = await fetch('/api/superartifact/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: state.id,
          code: state.content,
          language: state.language,
        }),
      });

      const result = await response.json();
      setExecutionResult(result.result);

      if (result.result.error) {
        toast.error(`Ошибка выполнения: ${result.result.error}`);
      } else {
        toast.success('Код выполнен успешно');
      }
    } catch (error) {
      console.error('Error executing code:', error);
      toast.error('Не удалось выполнить код');
    } finally {
      setIsExecuting(false);
    }
  }, [state]);

  // Сохранение изменений
  const handleSave = useCallback(async (newContent: string) => {
    if (!state.id) return;

    try {
      const response = await fetch('/api/superartifact/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: state.id,
          content: newContent,
        }),
      });

      if (response.ok) {
        setState((prev) => ({
          ...prev,
          content: newContent,
          updatedAt: new Date(),
        }));
        toast.success('Изменения сохранены');
      }
    } catch (error) {
      console.error('Error saving:', error);
      toast.error('Не удалось сохранить изменения');
    }
  }, [state.id]);

  // Применение suggestion
  const handleApplySuggestion = useCallback(async (suggestionId: string, accept: boolean) => {
    if (!state.id) return;

    try {
      const response = await fetch('/api/superartifact/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: state.id,
          applySuggestion: {
            id: suggestionId,
            type: accept ? 'accept' : 'reject',
          },
        }),
      });

      const result = await response.json();
      if (result.success) {
        if (accept && result.content) {
          setState((prev) => ({
            ...prev,
            content: result.content,
          }));
        }
        setSuggestions((prev) => prev.filter((s) => s.id !== suggestionId));
        toast.success(accept ? 'Предложение принято' : 'Предложение отклонено');
      }
    } catch (error) {
      console.error('Error applying suggestion:', error);
      toast.error('Не удалось применить предложение');
    }
  }, [state.id]);

  // Рендер в зависимости от типа
  const renderContent = () => {
    switch (state.type) {
      case 'text':
        return (
          <div className="prose dark:prose-invert max-w-none p-6">
            {editable ? (
              <textarea
                value={state.content}
                onChange={(e) => handleSave(e.target.value)}
                className="w-full min-h-[400px] p-4 border rounded-lg dark:bg-gray-800"
              />
            ) : (
              <div dangerouslySetInnerHTML={{ __html: state.content }} />
            )}
          </div>
        );

      case 'code':
        return (
          <CodeEditor
            content={state.content}
            language={state.language || 'javascript'}
            fileName={state.title}
            readOnly={!editable}
            theme="dark"
            onChange={editable ? handleSave : undefined}
            onRun={handleExecute}
            suggestions={suggestions}
            executionResult={executionResult}
          />
        );

      case 'image':
        return (
          <div className="flex justify-center p-6">
            <img
              src={state.content}
              alt={state.title}
              className="max-w-full h-auto rounded-lg shadow-lg"
            />
          </div>
        );

      case 'table':
        return (
          <div className="p-6">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <tbody>
                  {/* Простой рендер таблицы, в реальности нужен парсер */}
                  <tr>
                    <td className="border p-2">Таблица в разработке</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        );

      default:
        return (
          <div className="p-6 text-center text-gray-500">
            Тип артефакта "{state.type}" пока не поддерживается
          </div>
        );
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto bg-white dark:bg-gray-900 rounded-lg shadow-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b dark:border-gray-700">
        <div className="flex items-center space-x-3">
          <h2 className="text-xl font-semibold">{state.title}</h2>
          <span className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded">
            {state.type}
          </span>
        </div>

        <div className="flex items-center space-x-2">
          {state.type === 'code' && (
            <button
              onClick={handleExecute}
              disabled={isExecuting}
              className="px-3 py-1 bg-green-500 hover:bg-green-600 disabled:bg-gray-400 text-white rounded-md text-sm transition-colors"
            >
              {isExecuting ? 'Выполняется...' : 'Выполнить'}
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="relative">
        {renderContent()}

        {/* Suggestions panel */}
        {suggestions.length > 0 && (
          <div className="absolute top-4 right-4 w-80 bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4 space-y-2">
            <h3 className="font-medium mb-2">AI Предложения</h3>
            {suggestions.map((suggestion) => (
              <div key={suggestion.id} className="p-2 bg-gray-50 dark:bg-gray-700 rounded">
                <p className="text-sm mb-2">{suggestion.description}</p>
                <div className="flex space-x-2">
                  <button
                    onClick={() => handleApplySuggestion(suggestion.id, true)}
                    className="px-2 py-1 bg-green-500 hover:bg-green-600 text-white text-xs rounded"
                  >
                    Принять
                  </button>
                  <button
                    onClick={() => handleApplySuggestion(suggestion.id, false)}
                    className="px-2 py-1 bg-red-500 hover:bg-red-600 text-white text-xs rounded"
                  >
                    Отклонить
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Execution Result */}
      {executionResult && (
        <div className="border-t dark:border-gray-700 p-4">
          <h3 className="font-medium mb-2">Результат выполнения:</h3>
          <pre className="p-3 bg-gray-100 dark:bg-gray-800 rounded text-sm overflow-x-auto">
            {executionResult.error ? (
              <span className="text-red-500">Ошибка: {executionResult.error}</span>
            ) : (
              <span className="text-green-500">{executionResult.output}</span>
            )}
          </pre>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between p-3 border-t dark:border-gray-700 text-xs text-gray-500">
        <span>Создан: {state.createdAt.toLocaleString()}</span>
        <span>Обновлён: {state.updatedAt.toLocaleString()}</span>
      </div>
    </div>
  );
}