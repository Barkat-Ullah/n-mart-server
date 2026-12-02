import type { PoolClient } from 'pg';
import { query } from '../../config/db';

export interface PasswordResetTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface PasswordResetTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
  created_at: Date;
}

function mapTokenRow(row: PasswordResetTokenRow): PasswordResetTokenRecord {
  return {
    id: row.id,
    userId: row.user_id,
    tokenHash: row.token_hash,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
    createdAt: row.created_at,
  };
}

export const authRepository = {
  async invalidateUserResetTokens(userId: string, client?: PoolClient): Promise<void> {
    const sql = `
      UPDATE password_reset_tokens
      SET used_at = NOW()
      WHERE user_id = $1 AND used_at IS NULL
    `;
    const params = [userId];

    if (client) {
      await client.query(sql, params);
    } else {
      await query(sql, params);
    }
  },

  async createPasswordResetToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    client?: PoolClient,
  ): Promise<PasswordResetTokenRecord> {
    const sql = `
      INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
      VALUES ($1, $2, $3)
      RETURNING id, user_id, token_hash, expires_at, used_at, created_at
    `;
    const params = [userId, tokenHash, expiresAt];

    const result = client
      ? await client.query<PasswordResetTokenRow>(sql, params)
      : await query<PasswordResetTokenRow>(sql, params);

    const row = result.rows[0];
    if (!row) {
      throw new Error('Failed to create password reset token');
    }

    return mapTokenRow(row);
  },

  async findPasswordResetTokenByHashForUpdate(
    tokenHash: string,
    client: PoolClient,
  ): Promise<PasswordResetTokenRecord | null> {
    const result = await client.query<PasswordResetTokenRow>(
      `
        SELECT id, user_id, token_hash, expires_at, used_at, created_at
        FROM password_reset_tokens
        WHERE token_hash = $1
        LIMIT 1
        FOR UPDATE
      `,
      [tokenHash],
    );

    const row = result.rows[0];
    return row ? mapTokenRow(row) : null;
  },
};

