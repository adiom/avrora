import type { UIMessage } from 'ai';

export interface ArtifactBrief {
  readonly goal?: string;
  readonly audience?: string;
  readonly tone?: string;
  readonly constraints?: readonly string[];
  readonly sources?: readonly string[];
  readonly successCriteria?: readonly string[];
}

export function buildArtifactBrief(
  messages: Pick<UIMessage, 'role' | 'parts'>[],
): ArtifactBrief {
  // Простейшая эвристика: извлекаем последние пользовательские части текста
  const lastUserText = messages
    .slice()
    .reverse()
    .find((m) => m.role === 'user');

  const text = lastUserText
    ? lastUserText.parts
        .map((p) => (typeof p === 'string' ? p : ''))
        .join(' ')
        .trim()
    : '';

  const brief: ArtifactBrief = {
    goal: text ? text.slice(0, 500) : undefined,
    constraints: [],
    sources: [],
    successCriteria: [],
  };

  return brief;
}

export function makeSystemFromBrief(
  brief: ArtifactBrief | undefined,
  kind: 'text' | 'code' | 'sheet' | 'image',
): string {
  if (!brief) {
    return '';
  }

  const lines: string[] = [];
  lines.push('Контекстный бриф для артефакта:');
  if (brief?.goal) {
    lines.push(`- цель: ${brief.goal}`);
  }
  if (brief?.audience) {
    lines.push(`- аудитория: ${brief.audience}`);
  }
  if (brief?.tone) {
    lines.push(`- тон: ${brief.tone}`);
  }
  if (brief?.constraints?.length) {
    lines.push(`- ограничения: ${brief.constraints.join('; ')}`);
  }
  if (brief?.sources?.length) {
    lines.push(`- источники: ${brief.sources.join('; ')}`);
  }
  if (brief?.successCriteria?.length) {
    lines.push(`- критерии успеха: ${brief.successCriteria.join('; ')}`);
  }

  lines.push(`Тип артефакта: ${kind}`);

  return lines.join('\n');
}
