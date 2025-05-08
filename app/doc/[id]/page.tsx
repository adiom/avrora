import { auth } from '@/app/(auth)/auth';
import { getDocumentById } from '@/lib/db/queries';
import { redirect } from 'next/navigation';
import DocumentView from './document-view';
import type { Metadata, ResolvingMetadata } from 'next';

interface PageProps {
  params: {
    id: string;
  };
}

// Генерация метаданных для страницы
export async function generateMetadata(
  { params }: PageProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const document = await getDocumentById({ id: params.id });

  if (!document) {
    return {
      title: 'Документ не найден',
      description: 'Запрашиваемый документ не существует или был удален.',
    };
  }

  // Получаем предыдущие метаданные (если есть)
  const previousImages = (await parent).openGraph?.images || [];

  return {
    title: document.title,
    description: document.content?.slice(0, 160) || 'Документ без описания',
    openGraph: {
      title: document.title,
      description: document.content?.slice(0, 160) || 'Документ без описания',
      type: 'article',
      publishedTime: document.createdAt.toISOString(),
      authors: ['Canfly AI'],
      images: previousImages,
    },
    twitter: {
      card: 'summary_large_image',
      title: document.title,
      description: document.content?.slice(0, 160) || 'Документ без описания',
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
  };
}

export default async function DocumentPage({ params }: PageProps) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect('/login');
  }

  const id = await Promise.resolve(params.id);
  const document = await getDocumentById({ id });
  if (!document) {
    redirect('/404');
  }

  return <DocumentView document={document} />;
}
