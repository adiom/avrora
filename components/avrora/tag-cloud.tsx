'use client';

interface TagCloudProps {
  tags: string[];
  onTagClick?: (tag: string) => void;
}

export function TagCloud({ tags, onTagClick }: TagCloudProps) {
  if (tags.length === 0) {
    return (
      <div className="rounded-lg border bg-white p-8 text-center text-gray-500">
        Пока нет тегов
      </div>
    );
  }

  // Подсчитываем частоту использования тегов
  const tagCounts = tags.reduce(
    (acc, tag) => {
      acc[tag] = (acc[tag] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const uniqueTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
  const maxCount = Math.max(...uniqueTags.map(([, count]) => count));

  return (
    <div className="rounded-lg border bg-white p-6">
      <h3 className="mb-4 font-semibold text-gray-800">Облако тегов</h3>
      <div className="flex flex-wrap gap-2">
        {uniqueTags.map(([tag, count]) => {
          const size = Math.max(12, Math.min(24, 12 + (count / maxCount) * 12));
          const opacity = Math.max(0.5, count / maxCount);

          return (
            <button
              key={tag}
              type="button"
              onClick={() => onTagClick?.(tag)}
              className="rounded-full bg-gradient-to-r from-purple-100 to-pink-100 px-3 py-1 transition-all hover:from-purple-200 hover:to-pink-200"
              style={{
                fontSize: `${size}px`,
                opacity,
              }}
            >
              #{tag} <span className="text-xs text-gray-500">({count})</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
