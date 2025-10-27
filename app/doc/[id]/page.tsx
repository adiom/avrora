import { getDocumentById } from '@/lib/db/queries';
import { redirect } from 'next/navigation';
import DocumentView from './document-view';
import type { Metadata, ResolvingMetadata } from 'next';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

// Генерация метаданных для страницы
export async function generateMetadata(
  { params }: PageProps,
  parent: ResolvingMetadata,
): Promise<Metadata> {
  try {
    const { id } = await params;
    logger.info('Generating metadata for document', { id });
    
    const document = await getDocumentById({ id });

    if (!document) {
      logger.warn('Document not found for metadata generation', { id });
      return {
        title: 'Документ не найден',
        description: 'Запрашиваемый документ не существует или был удален.',
      };
    }

    // Получаем предыдущие метаданные (если есть)
    const previousImages = (await parent).openGraph?.images || [];

    const description =
      document.content?.slice(0, 160) || 'Документ без описания';
    const fullTitle = `${document.title} | Avrora`;

    logger.info('Successfully generated metadata for document', { id, title: fullTitle });

    return {
      title: fullTitle,
      description: `${description} - Создано с помощью Avrora - умного помощника для работы с документами и кодом.`,
      keywords: [
        'Avrora',
        'Canfly',
        'AI',
        'искусственный интеллект',
        'документы',
        'код',
        'помощник',
      ],
      authors: [{ name: 'Canfly AI' }],
      creator: 'Canfly AI',
      publisher: 'avrora.click',
      openGraph: {
        title: fullTitle,
        description: `${description} - Создано с помощью Avrora`,
        type: 'article',
        publishedTime: document.createdAt.toISOString(),
        modifiedTime: document.createdAt.toISOString(),
        authors: ['Canfly AI'],
        siteName: 'Avrora',
        url: `https://avrora.click/doc/${id}`,
        images: [
          {
            url: 'https://avrora.click/og-image.png',
            width: 1200,
            height: 630,
            alt: 'Avrora - Умный помощник для работы с документами',
          },
          ...previousImages,
        ],
      },
      twitter: {
        card: 'summary_large_image',
        title: fullTitle,
        description: `${description} - Создано с помощью Avrora`,
        creator: '@canfly_ai',
        images: ['https://avrora.click/og-image.png'],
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
      alternates: {
        canonical: `https://avrora.click/doc/${id}`,
      },
    };
  } catch (error) {
    logger.error('Error generating metadata for document', { 
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      id: await (await params).id 
    });
    
    return {
      title: 'Ошибка загрузки документа',
      description: 'Произошла ошибка при загрузке запрашиваемого документа.',
    };
  }
}

export default async function DocumentPage({ params }: PageProps) {
  try {
    const { id } = await params;
    logger.info('Loading document page', { id });
    
    const document = await getDocumentById({ id });

    if (!document) {
      logger.warn('Document not found, redirecting to 404', { id });
      redirect('/404');
    }

    // Все документы доступны без авторизации
    logger.info('Successfully loaded document', { id, title: document.title });

    return <DocumentView document={document} />;
  } catch (error) {
    logger.error('Error loading document page', { 
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
      id: (await params).id 
    });
    
    redirect('/500');
  }
/}
