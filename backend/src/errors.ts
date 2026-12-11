/** An error we expect and know how to show to the client. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: string[],
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const badRequest = (msg: string, details?: string[]) => new AppError(400, msg, details);
export const unauthorized = (msg = 'Authentication required') => new AppError(401, msg);
export const forbidden = (msg = 'You are not allowed to do that') => new AppError(403, msg);
export const notFound = (what: string) => new AppError(404, `${what} not found`);
export const conflict = (msg: string) => new AppError(409, msg);

export function isUniqueViolation(err: unknown): boolean {
  // node:sqlite reports 2067 (SQLITE_CONSTRAINT_UNIQUE) in errcode
  return typeof err === 'object' && err !== null && (err as { errcode?: number }).errcode === 2067;
}
