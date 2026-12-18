import { isSupportedRole, type SupportedRole } from './permissions';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  employeeId: number;
  role: string;
  name: string;
  owner: boolean;
}

export interface AuthenticatedUser {
  employeeId: number;
  role: SupportedRole;
  name: string;
  owner: boolean;
}

export interface AuthSession {
  accessToken: string;
  expiresAt: number;
  user: AuthenticatedUser;
}

export function isAuthSession(value: unknown): value is AuthSession {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const { accessToken, expiresAt, user } = value as Partial<AuthSession>;

  return (
    typeof accessToken === 'string' &&
    accessToken.length > 0 &&
    typeof expiresAt === 'number' &&
    Number.isFinite(expiresAt) &&
    expiresAt > Date.now() &&
    typeof user === 'object' &&
    user !== null &&
    Number.isInteger(user.employeeId) &&
    typeof user.name === 'string' &&
    typeof user.owner === 'boolean' &&
    isSupportedRole(user.role)
  );
}
