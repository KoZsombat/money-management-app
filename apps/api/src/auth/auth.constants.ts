import type { Auth } from 'better-auth';

export const AUTH = Symbol('AUTH');
export const AUTH_BASE_PATH = '/api/auth';

export type AuthHandler = Pick<Auth, 'handler'>;
