import { type NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/(auth)/auth';
import { generateUUID } from '@/lib/utils';
import { saveMessages } from '@/lib/db/queries';
import { getWeather } from '@/lib/ai/tools/get-weather';

const toolsMap = {
  getWeather,
};

export async function POST(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { toolName, toolArgs, chatId, messageText } = body;

    if (!toolName || !chatId) {
      return NextResponse.json({ error: 'Tool name and chat ID are required' }, { status: 400 });
    }

    const tool = toolsMap[toolName as keyof typeof toolsMap];

    if (!tool) {
      return NextResponse.json({ error: `Tool '${toolName}' not found` }, { status: 404 });
    }

    console.log(`🔧 Calling tool: ${toolName}`, toolArgs);

    // Проверяем что tool существует и имеет execute метод
    if (!tool || typeof tool.execute !== 'function') {
      return NextResponse.json({ error: `Tool '${toolName}' is not available` }, { status: 500 });
    }

    // Вызываем tool - getWeather уже является готовым tool объектом
    const toolResult = await tool.execute(toolArgs || { latitude: 55.7558, longitude: 37.6173 } as any);

    console.log(`✅ Tool ${toolName} result:`, toolResult);

    // Создаем сообщение с результатом tool
    const toolMessage = {
      id: generateUUID(),
      chatId,
      role: 'tool', // Используем role: 'tool' для результатов инструментов
      parts: [
        {
          type: 'text',
          text: `**Tool: ${toolName}**\n\n${messageText || 'Результат выполнения инструмента:'}\n\`\`\`\n${JSON.stringify(toolResult, null, 2)}\n\`\`\``
        }
      ],
      createdAt: new Date(),
      attachments: [],
    };

    // Сохраняем сообщение в базе данных
    await saveMessages({ messages: [toolMessage] });

    return NextResponse.json({
      success: true,
      result: toolResult,
      message: toolMessage
    });

  } catch (error) {
    console.error('❌ Error calling tool:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
