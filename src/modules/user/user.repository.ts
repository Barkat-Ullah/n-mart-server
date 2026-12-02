import { query } from '../../config/db';
import type { UserRole } from '../../types/express';
import type { CreateUserInput, PublicUser, UserWithPassword } from './user.types';

interface PublicUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

interface UserWithPasswordRow extends PublicUserRow {
  password_hash: string;
}

function mapPublicUserRow(row: PublicUserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapUserWithPasswordRow(row: UserWithPasswordRow): UserWithPassword {
  return {
    ...mapPublicUserRow(row),
    passwordHash: row.password_hash,
  };
}

export const userRepository = {
  async findById(id: string): Promise<PublicUser | null> {
    const result = await query<PublicUserRow>(
      `
        SELECT id, name, email, role, is_active, created_at, updated_at
        FROM users
        WHERE id = $1
        LIMIT 1
      `,
      [id],
    );

    const row = result.rows[0];
    return row ? mapPublicUserRow(row) : null;
  },

  async findByEmail(email: string): Promise<UserWithPassword | null> {
    const result = await query<UserWithPasswordRow>(
      `
        SELECT id, name, email, password_hash, role, is_active, created_at, updated_at
        FROM users
        WHERE email = $1
        LIMIT 1
      `,
      [email],
    );

    const row = result.rows[0];
    return row ? mapUserWithPasswordRow(row) : null;
  },

  async create(input: CreateUserInput): Promise<PublicUser> {
    const result = await query<PublicUserRow>(
      `
        INSERT INTO users (name, email, password_hash, role)
        VALUES ($1, $2, $3, $4)
        RETURNING id, name, email, role, is_active, created_at, updated_at
      `,
      [input.name, input.email, input.passwordHash, input.role ?? 'user'],
    );

    const row = result.rows[0];
    if (!row) {
      throw new Error('Failed to create user record');
    }

    return mapPublicUserRow(row);
  },
};
