'use client';

/**
 * SuperArtifactViewer Component
 *
 * Клиентский компонент для отображения SuperArtifact
 * Упрощённая версия без metadata/versions/suggestions
 */

import { useEffect, useState, useCallback, useMemo } from 'react';

interface ArtifactState {
  id: string;
  type: 'text' | 'code' | 'image' | 'sheet' | 'react';
  title: string;
  content: string;
  language?: string;
  visibility: 'private' | 'public';
  createdAt: Date;
}

interface SuperArtifactViewerProps {
  documentId?: string;
  initialState?: ArtifactState;
  editable?: boolean;
}

export default function SuperArtifactViewer({
  documentId,
  initialState,
  editable = false,
}: SuperArtifactViewerProps) {
  const [state, setState] = useState<ArtifactState>(
    initialState || {
      id: '',
      type: 'text',
      title: 'Новый артефакт',
      content: '',
      language: 'javascript',
      visibility: 'private',
      createdAt: new Date(),
    },
  );

  const [isExecuting, setIsExecuting] = useState(false);
  const [executionResult, setExecutionResult] = useState<any>(null);

  // Загружаем артефакт если есть documentId
  useEffect(() => {
    if (documentId && !initialState) {
      fetch(`/api/superartifact/${documentId}`)
        .then((res) => res.json())
        .then((data) => {
          setState({
            id: data.id,
            type: data.kind || 'text',
            title: data.title,
            content: data.content || '',
            language: 'javascript',
            visibility: data.visibility,
            createdAt: new Date(data.createdAt),
          });
        })
        .catch((err) => {
          console.error('Error loading artifact:', err);
        });
    }
  }, [documentId, initialState]);

  // Выполнение кода
  const handleExecute = useCallback(async () => {
    if (state.type !== 'code' || !state.id) {
      return;
    }

    setIsExecuting(true);
    try {
      const response = await fetch('/api/superartifact/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: state.id,
          code: state.content,
          language: state.language || 'javascript',
        }),
      });

      const result = await response.json();
      setExecutionResult(result.result);

      if (result.result?.error) {
      } else {
      }
    } catch (error) {
      console.error('Error executing code:', error);
    } finally {
      setIsExecuting(false);
    }
  }, [state]);

  // Сохранение изменений
  const handleSave = useCallback(
    async (newContent: string) => {
      if (!state.id) {
        return;
      }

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
          }));
          toast.success('Изменения сохранены');
        }
      } catch (error) {
        console.error('Error saving:', error);
        toast.error('Не удалось сохранить изменения');
      }
    },
    [state.id],
  );

  // Рендер в зависимости от типа
  const renderReactApp = useMemo(() => {
    if (state.type !== 'react') {
      return null;
    }
    // Примитивный sandbox: пытаемся извлечь компонент из содержимого
    // Ожидаем что AI сгенерирует что-то вроде: export default function MyApp() { ... }
    try {
      const fn = new Function(
        'React',
        `${state.content}; return (typeof App !== 'undefined' ? App : (typeof MyApp !== 'undefined' ? MyApp : null));`,
      );
      const Comp = fn(require('react'));
      if (Comp) {
        return <Comp />;
      }
    } catch (_e) {
      // swallow
    }
    return (
      <pre className="text-xs whitespace-pre-wrap p-4 bg-gray-100 dark:bg-gray-800 rounded">
        {state.content.slice(0, 3000)}
      </pre>
    );
  }, [state]);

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
          <div className="p-4">
            <pre className="p-4 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-x-auto">
              <code className={`language-${state.language || 'javascript'}`}>
                {state.content}
              </code>
            </pre>
          </div>
        );
      case 'react':
        return (
          <div className="p-4">
            <h3 className="text-sm font-medium mb-2">
              Предпросмотр React компонента
            </h3>
            <div className="border rounded p-4 bg-white dark:bg-gray-900">
              {renderReactApp}
            </div>
            <details className="mt-4">
              <summary className="cursor-pointer text-xs text-muted-foreground">
                Показать исходник
              </summary>
              <pre className="mt-2 p-4 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-x-auto text-xs">
                {state.content}
              </pre>
            </details>
          </div>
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

      case 'sheet':
        return (
          <div className="p-6">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <tbody>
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
      <div className="relative">{renderContent()}</div>

      {/* Execution Result */}
      {executionResult && (
        <div className="border-t dark:border-gray-700 p-4">
          <h3 className="font-medium mb-2">Результат выполнения:</h3>
          <pre className="p-3 bg-gray-100 dark:bg-gray-800 rounded text-sm overflow-x-auto">
            {executionResult.error ? (
              <span className="text-red-500">
                Ошибка: {executionResult.error}
              </span>
            ) : (
              <span className="text-green-500">{executionResult.output}</span>
            )}
          </pre>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between p-3 border-t dark:border-gray-700 text-xs text-gray-500">
        <span>Создан: {state.createdAt.toLocaleString()}</span>
      </div>
    </div>
  );
}
