import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Changelog - Canfly Avrora',
  description: 'История изменений Canfly Avrora',
};

interface ChangelogEntry {
  version: string;
  date: string;
  changes: {
    type: 'added' | 'changed' | 'deprecated' | 'removed' | 'fixed' | 'security';
    description: string;
  }[];
}

const changelog: ChangelogEntry[] = [
  {
    version: '1.0.0',
    date: '2024-03-20',
    changes: [
      {
        type: 'added',
        description: 'Начальная версия Canfly Avrora',
      },
    ],
  },
];

const getTypeEmoji = (type: ChangelogEntry['changes'][0]['type']) => {
  switch (type) {
    case 'added':
      return '✨';
    case 'changed':
      return '🔄';
    case 'deprecated':
      return '⚠️';
    case 'removed':
      return '🗑️';
    case 'fixed':
      return '🐛';
    case 'security':
      return '🔒';
    default:
      return '📝';
  }
};

const getTypeColor = (type: ChangelogEntry['changes'][0]['type']) => {
  switch (type) {
    case 'added':
      return 'text-green-500';
    case 'changed':
      return 'text-blue-500';
    case 'deprecated':
      return 'text-yellow-500';
    case 'removed':
      return 'text-red-500';
    case 'fixed':
      return 'text-purple-500';
    case 'security':
      return 'text-orange-500';
    default:
      return 'text-gray-500';
  }
};

export default function ChangelogPage() {
  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-4xl font-bold mb-8">Changelog</h1>
      <div className="space-y-12">
        {changelog.map((entry) => (
          <div key={entry.version} className="border-b pb-8">
            <div className="flex items-center gap-4 mb-4">
              <h2 className="text-2xl font-semibold">v{entry.version}</h2>
              <span className="text-gray-500">{entry.date}</span>
            </div>
            <ul className="space-y-2">
              {entry.changes.map((change) => (
                <li
                  key={`${change.type}-${change.description}`}
                  className="flex items-start gap-2"
                >
                  <span className="text-xl">{getTypeEmoji(change.type)}</span>
                  <span className={getTypeColor(change.type)}>
                    {change.description}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
