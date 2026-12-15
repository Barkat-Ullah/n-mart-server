import type { UserRole } from '../../types/express';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  role: UserRole;
  isActive: boolean;
  isVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserWithPassword extends PublicUser {
  passwordHash: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  passwordHash: string;
  phone?: string | null;
  avatar?: string | null;
  role?: UserRole;
  isVerified?: boolean;
}

export interface UpdateUserProfileData {
  name?: string;
  phone?: string | null;
  avatar?: string | null;
}

export interface ListUsersQuery {
  page: number;
  limit: number;
}

export interface PaginationMeta extends Record<string, unknown> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListUsersResult {
  users: PublicUser[];
  meta: PaginationMeta;
}

export function toPublicUser(user: UserWithPassword): PublicUser {
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return publicUser;
}
