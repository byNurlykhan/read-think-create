export type AppErrorCode =
  | 'AUTH'
  | 'BLOCKED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'NETWORK'
  | 'UNKNOWN';

export class AppError extends Error {
  code: AppErrorCode;

  constructor(code: AppErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

export function errorMessage(error: unknown, fallback = 'Бірдеңе дұрыс болмады. Қайталап көріңіз.'): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === 'string' && error.trim()) return error;
  return fallback;
}

export function isAuthError(error: unknown): boolean {
  return error instanceof AppError && (error.code === 'AUTH' || error.code === 'BLOCKED');
}
