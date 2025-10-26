/**
 * Безопасное логирование, которое не падает при EPIPE ошибках
 */
export const safeLog = {
  log: (...args: any[]) => {
    try {
      console.log(...args);
    } catch (error) {
      // Игнорируем EPIPE ошибки
      if ((error as any)?.code !== 'EPIPE') {
        // Другие ошибки логируем в stderr
        process.stderr.write(`[LOG ERROR]: ${error}\n`);
      }
    }
  },
  error: (...args: any[]) => {
    try {
      console.error(...args);
    } catch (error) {
      if ((error as any)?.code !== 'EPIPE') {
        process.stderr.write(`[ERROR LOG ERROR]: ${error}\n`);
      }
    }
  },
  warn: (...args: any[]) => {
    try {
      console.warn(...args);
    } catch (error) {
      if ((error as any)?.code !== 'EPIPE') {
        process.stderr.write(`[WARN ERROR]: ${error}\n`);
      }
    }
  },
  info: (...args: any[]) => {
    try {
      console.info(...args);
    } catch (error) {
      if ((error as any)?.code !== 'EPIPE') {
        process.stderr.write(`[INFO ERROR]: ${error}\n`);
      }
    }
  },
};
