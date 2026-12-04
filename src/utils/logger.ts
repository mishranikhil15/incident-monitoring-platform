import { config } from '../config/env';

type Level = 'debug' | 'info' | 'warn' | 'error';

const order: Record<Level, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function write(
  level: Level,
  message: string,
  data?: Record<string, unknown>,
): void {
  if (config.logLevel === 'silent') return;
  const threshold = order[config.logLevel as Level] ?? order.info;
  if (order[level] < threshold) return;
  const line = JSON.stringify({
    level,
    time: new Date().toISOString(),
    message,
    ...data,
  });
  if (level === 'error') console.error(line);
  else console.log(line);
}

export const logger = {
  debug: (message: string, data?: Record<string, unknown>): void =>
    write('debug', message, data),
  info: (message: string, data?: Record<string, unknown>): void =>
    write('info', message, data),
  warn: (message: string, data?: Record<string, unknown>): void =>
    write('warn', message, data),
  error: (message: string, data?: Record<string, unknown>): void =>
    write('error', message, data),
};

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
