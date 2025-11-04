import { createDocumentHandler } from '@/lib/artifacts/server';

export const imageDocumentHandler = createDocumentHandler<'image'>({
  kind: 'image',
  onCreateDocument: async ({ title, dataStream }) => {
    let draftContent = '';

    // Прямой вызов к OpenRouter API для генерации изображений
    const response = await fetch(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'X-Title': 'Avrora',
          'HTTP-Referer': 'https://avrora.click',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash-image-preview',
          messages: [
            {
              role: 'user',
              content: title,
            },
          ],
          modalities: ['image', 'text'],
        }),
      },
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenRouter API error: ${response.status} ${error}`);
    }

    const result = await response.json();

    // Получаем изображение из ответа
    const message = result.choices?.[0]?.message;
    const images = message?.images;

    if (!images || images.length === 0) {
      console.error('❌ No images in OpenRouter response');
      console.error('Response structure:', JSON.stringify(result, null, 2));
      throw new Error(
        'OpenRouter не вернул изображение. Возможно, модель недоступна или запрос был отклонён.',
      );
    }

    const imageUrl = images[0].image_url.url; // data:image/png;base64,...
    const base64Data = imageUrl.split(',')[1]; // Убираем префикс data:image/png;base64,

    draftContent = base64Data;

    (dataStream as any).write({
      type: 'data',

      value: [
        {
          type: 'image-delta',
          content: base64Data,
        },
      ],
    });

    return draftContent;
  },
  onUpdateDocument: async ({ description, dataStream }) => {
    let draftContent = '';

    // Прямой вызов к OpenRouter API для генерации изображений
    const response = await fetch(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'X-Title': 'Avrora',
          'HTTP-Referer': 'https://avrora.click',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash-image-preview',
          messages: [
            {
              role: 'user',
              content: description,
            },
          ],
          modalities: ['image', 'text'],
        }),
      },
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenRouter API error: ${response.status} ${error}`);
    }

    const result = await response.json();

    // Получаем изображение из ответа
    const message = result.choices?.[0]?.message;
    const images = message?.images;

    if (!images || images.length === 0) {
      console.error('❌ No images in OpenRouter response');
      console.error('Response structure:', JSON.stringify(result, null, 2));
      throw new Error(
        'OpenRouter не вернул изображение. Возможно, модель недоступна или запрос был отклонён.',
      );
    }

    const imageUrl = images[0].image_url.url; // data:image/png;base64,...
    const base64Data = imageUrl.split(',')[1]; // Убираем префикс data:image/png;base64,

    draftContent = base64Data;

    (dataStream as any).write({
      type: 'data',

      value: [
        {
          type: 'image-delta',
          content: base64Data,
        },
      ],
    });

    return draftContent;
  },
});
