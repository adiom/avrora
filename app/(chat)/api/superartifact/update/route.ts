/**
 * API endpoint для обновления SuperArtifact
 *
 * Упрощённая версия без metadata и версий
 * так как их нет в схеме БД
 */

import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getDocumentsById, updateDocument } from '@/lib/db/queries';

interface UpdateRequest {
  documentId: string;
  content?: string;
  title?: string;
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body: UpdateRequest = await request.json();
    const { documentId, content, title } = body;

    // Проверяем доступ к документу
    const documents = await getDocumentsById({ id: documentId });
    const document = documents[0];

    if (!document || document.userId !== session.user.id) {
      return NextResponse.json(
        { error: 'Document not found or access denied' },
        { status: 404 },
      );
    }

    // Обновляем документ
    const updates: any = {};
    if (content !== undefined) {
      updates.content = content;
    }
    if (title !== undefined) {
      updates.title = title;
    }

    if (Object.keys(updates).length > 0) {
      await updateDocument({
        id: documentId,
        ...updates,
      });
    }

    return NextResponse.json({
      success: true,
      document: {
        ...document,
        ...updates,
      },
    });
  } catch (error) {
    console.error('Error updating SuperArtifact:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}
