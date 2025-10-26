'use client';

interface CodeBlockProps {
  node?: any;
  inline?: boolean;
  className?: string;
  children?: React.ReactNode;
  [key: string]: any;
}

export function CodeBlock({
  node,
  inline = false,
  className = '',
  children,
  ...props
}: CodeBlockProps) {
  if (inline) {
    return (
      <code
        className={`bg-zinc-100 dark:bg-zinc-800 px-1 py-0.5 rounded-md text-sm ${className}`}
        {...props}
      >
        {children}
      </code>
    );
  }

  // Проверяем, находимся ли мы внутри <pre> элемента
  const isInsidePre = node?.parent?.tagName === 'pre';

  if (isInsidePre) {
    // Если мы внутри <pre>, просто возвращаем <code>
    return (
      <code className="whitespace-pre-wrap break-words font-mono" {...props}>
        {children}
      </code>
    );
  }

  // Если это отдельный блок кода, создаем полную структуру
  // But now we're using PreComponent instead of actual <pre> tags
  return (
    <div className="not-prose flex flex-col my-4">
      <div className="text-sm w-full overflow-x-auto dark:bg-zinc-900 p-4 border border-zinc-200 dark:border-zinc-700 rounded-xl dark:text-zinc-50 text-zinc-900">
        <div className="m-0 p-0 bg-transparent whitespace-pre-wrap break-words font-mono">
          <code className="whitespace-pre-wrap break-words font-mono">
            {children}
          </code>
        </div>
      </div>
    </div>
  );
}
