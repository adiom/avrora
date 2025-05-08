import { auth } from '@/app/(auth)/auth';
import { getDocumentById } from '@/lib/db/queries';
import { redirect } from 'next/navigation';
import DocumentView from './document-view';

interface PageProps {
  params: {
    id: string;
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
