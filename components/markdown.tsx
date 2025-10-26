import Link from 'next/link';
import React, { memo } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CodeBlock } from './code-block';
import { MemoryBlock } from './memory-block';

// Custom component to handle pre tags properly
const PreComponent = ({ children }: { children: React.ReactNode }) => (
  <div className="whitespace-pre-wrap break-words font-mono my-4">
    {children}
  </div>
);

// Custom paragraph component that handles pre tags correctly
const ParagraphComponent = ({
  children,
  ...props
}: { children: React.ReactNode }) => {
  // Check if any child is a PreComponent
  const hasPreChild = React.Children.toArray(children).some(
    (child) => React.isValidElement(child) && child.type === PreComponent,
  );

  // If there's a pre child, render as div to avoid nesting pre inside p
  if (hasPreChild) {
    return <div {...props}>{children}</div>;
  }

  return (
    <p className="mb-4" {...props}>
      {children}
    </p>
  );
};

const components: Partial<Components> = {
  code: CodeBlock,
  pre: PreComponent,
  p: ParagraphComponent,
  ol: ({ node, children, ...props }) => {
    return (
      <ol className="list-decimal list-outside ml-4" {...props}>
        {children}
      </ol>
    );
  },
  li: ({ node, children, ...props }) => {
    return (
      <li className="py-1" {...props}>
        {children}
      </li>
    );
  },
  ul: ({ node, children, ...props }) => {
    return (
      <ul className="list-decimal list-outside ml-4" {...props}>
        {children}
      </ul>
    );
  },
  strong: ({ node, children, ...props }) => {
    return (
      <span className="font-semibold" {...props}>
        {children}
      </span>
    );
  },
  a: ({ node, children, ...props }) => {
    return (
      // @ts-expect-error
      <Link
        className="text-blue-500 hover:underline"
        target="_blank"
        rel="noreferrer"
        {...props}
      >
        {children}
      </Link>
    );
  },
  h1: ({ node, children, ...props }) => {
    return (
      <h1 className="text-3xl font-semibold mt-6 mb-2" {...props}>
        {children}
      </h1>
    );
  },
  h2: ({ node, children, ...props }) => {
    return (
      <h2 className="text-2xl font-semibold mt-6 mb-2" {...props}>
        {children}
      </h2>
    );
  },
  h3: ({ node, children, ...props }) => {
    return (
      <h3 className="text-xl font-semibold mt-6 mb-2" {...props}>
        {children}
      </h3>
    );
  },
  h4: ({ node, children, ...props }) => {
    return (
      <h4 className="text-lg font-semibold mt-6 mb-2" {...props}>
        {children}
      </h4>
    );
  },
  h5: ({ node, children, ...props }) => {
    return (
      <h5 className="text-base font-semibold mt-6 mb-2" {...props}>
        {children}
      </h5>
    );
  },
  h6: ({ node, children, ...props }) => {
    return (
      <h6 className="text-sm font-semibold mt-6 mb-2" {...props}>
        {children}
      </h6>
    );
  },
};

const remarkPlugins = [remarkGfm];

const NonMemoizedMarkdown = ({ children }: { children: string }) => {
  // Проверяем, содержит ли текст ответ из памяти
  const isMemoryResponse =
    children?.includes('Не нашла ничего похожего в памяти') ||
    (children?.includes('Нашла') && children?.includes('воспоминаний')) ||
    (children?.includes('🤔') && children?.includes('памяти')) ||
    children?.includes('памяти по запросу');

  if (isMemoryResponse) {
    return <MemoryBlock>{children}</MemoryBlock>;
  }

  if (!children) {
    return null;
  }

  return (
    <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
      {children}
    </ReactMarkdown>
  );
};

export const Markdown = memo(
  NonMemoizedMarkdown,
  (prevProps, nextProps) => prevProps.children === nextProps.children,
);
