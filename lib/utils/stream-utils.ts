/**
 * Утилиты для работы со стримами данных
 */

/**
 * Создаёт writer для dataStream
 * @param dataStream - объект dataStream из AI SDK
 */
export function createDataStreamWriter(dataStream: any) {
  if (!dataStream) {
    throw new Error('dataStream is required');
  }

  // Проверяем разные возможные интерфейсы dataStream
  if (typeof dataStream.write === 'function') {
    // Прямой интерфейс write
    return {
      write: (data: any) => {
        dataStream.write(data);
      },
    };
  }

  if (typeof dataStream.append === 'function') {
    // Интерфейс append (старый формат)
    return {
      write: (data: any) => {
        dataStream.append(data);
      },
    };
  }

  if (typeof dataStream.writeData === 'function') {
    // Интерфейс writeData
    return {
      write: (data: any) => {
        dataStream.writeData(data);
      },
    };
  }

  // Fallback - пробуем использовать как есть
  console.warn('Unknown dataStream interface, using as-is');
  return {
    write: (data: any) => {
      try {
        if (dataStream.write) {
          dataStream.write(data);
        } else if (dataStream.append) {
          dataStream.append(data);
        } else {
          console.error('Cannot write to dataStream:', data);
        }
      } catch (error) {
        console.error('Error writing to dataStream:', error);
      }
    },
  };
}

/**
 * Безопасно записывает в dataStream
 */
export function safeWriteToStream(dataStream: any, data: any) {
  try {
    const writer = createDataStreamWriter(dataStream);
    writer.write(data);
  } catch (error) {
    console.error('Failed to write to stream:', error);
  }
}
