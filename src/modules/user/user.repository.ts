import type { PoolClient } from 'pg';
import { query } from '../../config/db';
import type { UserRole } from '../../types/express';
import type {
  CreateUserInput,
  PublicUser,
  UpdateUserProfileData,
  UserWithPassword,
} from './user.types';

interface PublicUserRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  created_at: Date;
  updated_at: Date;
}

interface UserWithPasswordRow extends PublicUserRow {
  password_hash: string;
}

interface CountRow {
  total: number;
}

const PUBLIC_USER_COLUMNS = `
  id,
  name,
  email,
  phone,
  avatar,
  role,
  is_active,
  is_verified,
  created_at,
  updated_at
`;

function mapPublicUserRow(row: PublicUserRow): PublicUser {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    avatar: row.avatar,
    role: row.role,
    isActive: row.is_active,
    isVerified: row.is_verified,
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
  async findAll(limit: number, offset: number): Promise<{ users: PublicUser[]; total: number }> {
    const [usersResult, countResult] = await Promise.all([
      query<PublicUserRow>(
        `
          SELECT ${PUBLIC_USER_COLUMNS}
          FROM users
          ORDER BY created_at DESC
          LIMIT $1 OFFSET $2
        `,
        [limit, offset],
      ),
      query<CountRow>('SELECT COUNT(*)::int AS total FROM users'),
    ]);

    const total = countResult.rows[0]?.total ?? 0;

    return {
      users: usersResult.rows.map(mapPublicUserRow),
      total,
    };
  },

  async findById(id: string): Promise<PublicUser | null> {
    const result = await query<PublicUserRow>(
      `
        SELECT ${PUBLIC_USER_COLUMNS}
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
        SELECT ${PUBLIC_USER_COLUMNS}, password_hash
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
        INSERT INTO users (name, email, password_hash, phone, avatar, role, is_verified)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING ${PUBLIC_USER_COLUMNS}
      `,
      [
        input.name,
        input.email,
        input.passwordHash,
        input.phone ?? null,
        input.avatar ?? null,
        input.role ?? 'user',
        input.isVerified ?? false,
      ],
    );

    const row = result.rows[0];
    if (!row) {
      throw new Error('Failed to create user record');
    }

    return mapPublicUserRow(row);
  },

  async updateProfile(id: string, data: UpdateUserProfileData): Promise<PublicUser | null> {
    const assignments: string[] = [];
    const params: unknown[] = [];

    const addField = (column: string, value: unknown): void => {
      params.push(value);
      assignments.push(`${column} = $${params.length}`);
    };

    if (data.name !== undefined) addField('name', data.name);
    if (data.phone !== undefined) addField('phone', data.phone);
    if (data.avatar !== undefined) addField('avatar', data.avatar);

    if (assignments.length === 0) {
      return this.findById(id);
    }

    params.push(id);
    const idParamIndex = params.length;

    const result = await query<PublicUserRow>(
      `
        UPDATE users
        SET ${assignments.join(', ')}
        WHERE id = $${idParamIndex}
        RETURNING ${PUBLIC_USER_COLUMNS}
      `,
      params,
    );

    const row = result.rows[0];
    return row ? mapPublicUserRow(row) : null;
  },

  async updatePasswordHash(
    userId: string,
    passwordHash: string,
    client?: PoolClient,
  ): Promise<boolean> {
    const sql = `
      UPDATE users
      SET password_hash = $1
      WHERE id = $2
      RETURNING id
    `;
    const params = [passwordHash, userId];

    const result = client
      ? await client.query<{ id: string }>(sql, params)
      : await query<{ id: string }>(sql, params);

    return (result.rowCount ?? 0) > 0;
  },
};
