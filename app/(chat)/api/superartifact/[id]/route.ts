/**
 * API endpoint для получения SuperArtifact
 *
 * GET /api/superartifact/[id]
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getDocumentsById } from '@/lib/db/queries';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const documentId = params.id;

    // Получаем документ
    const documents = await getDocumentsById({ id: documentId });
    const document = documents[0];

    if (!document) {
      return NextResponse.json(
        { error: 'Document not found' },
        { status: 404 }
      );
    }

    // Проверяем доступ
    // Документ доступен если:
    // 1. Владелец
    // 2. Публичный документ
    const isOwner = document.userId === session.user.id;
    const isPublic = document.visibility === 'public';

    if (!isOwner && !isPublic) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      );
    }

    // Форматируем ответ
    const response = {
      id: document.id,
      title: document.title,
      kind: document.kind,
      content: document.content,
      visibility: document.visibility,
      userId: document.userId,
      createdAt: document.createdAt,
      isOwner,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error fetching SuperArtifact:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}