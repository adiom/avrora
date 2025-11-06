/**
 * API endpoint для обновления SuperArtifact
 *
 * Поддерживает:
 * - Обновление контента
 * - Применение AI suggestions
 * - Сохранение версий
 * - Обновление метаданных
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { getDocumentById, updateDocument } from '@/lib/db/queries';
import { generateUUID } from '@/lib/utils';

interface UpdateRequest {
  documentId: string;
  content?: string;
  title?: string;
  metadata?: Record<string, any>;
  applySuggestion?: {
    id: string;
    type: 'accept' | 'reject';
  };
  version?: {
    action: 'save' | 'restore';
    versionId?: string;
    message?: string;
  };
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body: UpdateRequest = await request.json();
    const { documentId } = body;

    // Проверяем доступ к документу
    const document = await getDocumentById({ id: documentId });
    if (!document || document.userId !== session.user.id) {
      return NextResponse.json(
        { error: 'Document not found or access denied' },
        { status: 404 }
      );
    }

    // Обработка версий
    if (body.version) {
      const { action, versionId, message } = body.version;

      if (action === 'save') {
        // Сохраняем текущую версию
        const currentMetadata = document.metadata as any || {};
        const versions = currentMetadata.versions || [];

        versions.push({
          id: generateUUID(),
          content: document.content,
          timestamp: new Date().toISOString(),
          message: message || 'Version saved',
        });

        // Ограничиваем количество версий
        if (versions.length > 10) {
          versions.shift(); // Удаляем самую старую
        }

        await updateDocument({
          id: documentId,
          metadata: {
            ...currentMetadata,
            versions,
          },
        });

        return NextResponse.json({
          success: true,
          versionId: versions[versions.length - 1].id,
        });
      }

      if (action === 'restore' && versionId) {
        // Восстанавливаем версию
        const currentMetadata = document.metadata as any || {};
        const versions = currentMetadata.versions || [];
        const version = versions.find((v: any) => v.id === versionId);

        if (!version) {
          return NextResponse.json(
            { error: 'Version not found' },
            { status: 404 }
          );
        }

        await updateDocument({
          id: documentId,
          content: version.content,
          updatedAt: new Date(),
        });

        return NextResponse.json({
          success: true,
          content: version.content,
        });
      }
    }

    // Обработка suggestions
    if (body.applySuggestion) {
      const { id, type } = body.applySuggestion;
      const currentMetadata = document.metadata as any || {};
      const suggestions = currentMetadata.suggestions || [];

      const suggestion = suggestions.find((s: any) => s.id === id);
      if (!suggestion) {
        return NextResponse.json(
          { error: 'Suggestion not found' },
          { status: 404 }
        );
      }

      if (type === 'accept') {
        // Применяем suggestion к контенту
        let newContent = document.content;

        // Простая замена для демонстрации
        // В реальности нужна более умная логика
        if (suggestion.replacement) {
          newContent = newContent.replace(
            suggestion.original,
            suggestion.replacement
          );
        }

        await updateDocument({
          id: documentId,
          content: newContent,
          updatedAt: new Date(),
        });

        // Удаляем применённое suggestion
        const updatedSuggestions = suggestions.filter((s: any) => s.id !== id);
        await updateDocument({
          id: documentId,
          metadata: {
            ...currentMetadata,
            suggestions: updatedSuggestions,
          },
        });

        return NextResponse.json({
          success: true,
          content: newContent,
        });
      }

      if (type === 'reject') {
        // Просто удаляем suggestion
        const updatedSuggestions = suggestions.filter((s: any) => s.id !== id);
        await updateDocument({
          id: documentId,
          metadata: {
            ...currentMetadata,
            suggestions: updatedSuggestions,
          },
        });

        return NextResponse.json({
          success: true,
        });
      }
    }

    // Обычное обновление
    const updates: any = {};
    if (body.content !== undefined) updates.content = body.content;
    if (body.title !== undefined) updates.title = body.title;
    if (body.metadata !== undefined) {
      const currentMetadata = document.metadata as any || {};
      updates.metadata = { ...currentMetadata, ...body.metadata };
    }

    if (Object.keys(updates).length > 0) {
      updates.id = documentId;
      updates.updatedAt = new Date();
      await updateDocument(updates);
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
      { status: 500 }
    );
  }
}