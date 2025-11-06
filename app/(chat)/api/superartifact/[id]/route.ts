/**
 * API endpoint для получения SuperArtifact
 *
 * GET /api/superartifact/[id]
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getDocumentById } from '@/lib/db/queries';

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
    const document = await getDocumentById({ id: documentId });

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
      type: document.type,
      content: document.content,
      language: document.language,
      metadata: document.metadata || {},
      visibility: document.visibility,
      userId: document.userId,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
      isOwner,

      // Добавляем статистику
      stats: {
        views: (document.metadata as any)?.views || 0,
        executions: (document.metadata as any)?.executions || 0,
        versions: (document.metadata as any)?.versions?.length || 0,
        suggestions: (document.metadata as any)?.suggestions?.length || 0,
      },
    };

    // Увеличиваем счётчик просмотров
    if (!isOwner) {
      const metadata = document.metadata as any || {};
      metadata.views = (metadata.views || 0) + 1;
      // В фоне обновляем счётчик (не ждём)
      import('@/lib/db/queries').then(({ updateDocument }) =>
        updateDocument({ id: documentId, metadata }).catch(console.error)
      );
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error fetching SuperArtifact:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}