import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import type { UserRole } from '../types/express';
import { ApiError } from './ApiError';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
}

function isUserRole(value: unknown): value is UserRole {
  return value === 'admin' || value === 'user';
}

function isValidAccessPayload(decoded: string | JwtPayload): decoded is JwtPayload & {
  sub: string;
  email: string;
  role: UserRole;
} {
  return (
    typeof decoded === 'object' &&
    decoded !== null &&
    typeof decoded.sub === 'string' &&
    typeof decoded.email === 'string' &&
    isUserRole(decoded.role)
  );
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  };

  return jwt.sign(
    {
      email: payload.email,
      role: payload.role,
    },
    env.JWT_ACCESS_SECRET,
    {
      ...options,
      subject: payload.sub,
    },
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);

    if (!isValidAccessPayload(decoded)) {
      throw ApiError.unauthorized('Invalid access token payload');
    }

    return {
      sub: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      throw error;
    }

    if (error instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized('Access token has expired');
    }

    throw ApiError.unauthorized('Invalid access token');
  }
}
