// Сервис для загрузки файлов в Vercel Blob Storage

import { put } from '@vercel/blob';

/**
 * Загружает фото в Vercel Blob Storage и возвращает URL
 * Аналог функции upload_photo_to_vercel_blob из bot.py:81-110
 */
export async function uploadPhotoToVercelBlob(
  imageBuffer: Buffer,
  filename: string,
): Promise<string | null> {
  try {
    const blob = await put(filename, imageBuffer, {
      access: 'public',
      contentType: 'image/jpeg',
    });

    console.log('Photo uploaded successfully:', blob.url);
    return blob.url;
  } catch (error) {
    console.error('Error uploading photo to Vercel Blob:', error);
    return null;
  }
}

/**
 * Загружает файл в Vercel Blob Storage
 */
export async function uploadFileToVercelBlob(
  fileBuffer: Buffer,
  filename: string,
  contentType: string,
): Promise<string | null> {
  try {
    const blob = await put(filename, fileBuffer, {
      access: 'public',
      contentType,
    });

    console.log('File uploaded successfully:', blob.url);
    return blob.url;
  } catch (error) {
    console.error('Error uploading file to Vercel Blob:', error);
    return null;
  }
}
