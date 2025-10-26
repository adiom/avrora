
import { highlightCode } from '@/lib/shiki';
import { CodeBlock } from './code-block';

type ServerCodeBlockProps = {
  code: string;
  language: string;
};

export async function ServerCodeBlock({
  code,
  language,
}: ServerCodeBlockProps) {
  const highlightedCode = await highlightCode(code, language, 'github-light');
  return <CodeBlock code={code} highlightedCode={highlightedCode} />;
}
