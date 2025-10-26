import { put } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { z } from 'zod/v3';

import { auth } from '@/app/(auth)/auth';

// Use Blob instead of File since File is not available in Node.js environment
const FileSchema = z.object({
  file: z
    .instanceof(Blob)
    .refine((file) => file.size <= 5 * 1024 * 1024, {
      message: 'File size should be less than 5MB',
    })
    // Update the file type based on the kind of files you want to accept
    .refine((file) => ['image/jpeg', 'image/png'].includes(file.type), {
      message: 'File type should be JPEG or PNG',
    }),
});

export async function POST(request: Request) {
  console.log('📁 Upload request received');

  // Проверяем авторизацию через bot token или обычную сессию
  const botToken = request.headers.get('x-bot-token');
  const envBotToken = process.env.BOT_TOKEN;
  const isBotRequest = botToken === envBotToken;

  console.log('🔐 Auth debug:', {
    hasBotToken: !!botToken,
    botTokenPreview: botToken ? `${botToken.slice(0, 10)}...` : null,
    hasEnvToken: !!envBotToken,
    envTokenPreview: envBotToken ? `${envBotToken.slice(0, 10)}...` : null,
    tokensMatch: botToken === envBotToken,
    isBotRequest,
  });

  if (isBotRequest) {
    console.log(
      '🤖 Bot upload request detected - proceeding without session check',
    );
  } else {
    console.log('👤 Regular user request - checking session');
    const session = await auth();
    if (!session) {
      console.log('❌ No session found for regular user');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    console.log('✅ Session found for user:', session.user?.id);
  }

  if (request.body === null) {
    return new Response('Request body is empty', { status: 400 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as Blob;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    console.log('📁 File details:', {
      type: file.type,
      size: file.size,
      name: (file as File).name,
    });

    const validatedFile = FileSchema.safeParse({ file });

    if (!validatedFile.success) {
      const errorMessage = validatedFile.error.errors
        .map((error) => error.message)
        .join(', ');

      console.error('❌ File validation failed:', errorMessage);
      return NextResponse.json({ error: errorMessage }, { status: 400 });
    }

    // Get filename from formData since Blob doesn't have name property
    const filename = (formData.get('file') as File).name;
    const fileBuffer = await file.arrayBuffer();

    try {
      const data = await put(`${filename}`, fileBuffer, {
        access: 'public',
      });

      console.log('✅ File uploaded successfully:', data);
      return NextResponse.json(data);
    } catch (error) {
      console.error('❌ Upload failed:', error);
      return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
    }
  } catch (error) {
    console.error('❌ Request processing failed:', error);
    return NextResponse.json(
      { error: 'Failed to process request' },
      { status: 500 },
    );
  }
}
