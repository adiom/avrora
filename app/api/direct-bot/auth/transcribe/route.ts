// API роут для транскрипции аудио (проксирует на Python микросервис)

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export const maxDuration = 60;

/**
 * Проксирует запрос на транскрипцию к Python микросервису
 */
export async function POST(request: NextRequest) {
  try {
    const audioServiceUrl =
      process.env.AUDIO_SERVICE_URL || 'http://localhost:5000';

    // Получаем FormData из запроса
    const formData = await request.formData();
    const audioFile = formData.get('audio');

    if (!audioFile) {
      return NextResponse.json(
        { error: 'No audio file provided' },
        { status: 400 },
      );
    }

    // Пересылаем запрос к Python сервису
    const response = await fetch(`${audioServiceUrl}/transcribe`, {
      method: 'POST',
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('Error transcribing audio:', error);
    return NextResponse.json(
      { error: 'Internal server error', success: false },
      { status: 500 },
    );
  }
}

/**
 * GET endpoint для проверки состояния
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    message: 'Audio transcription endpoint is running',
  });
}
