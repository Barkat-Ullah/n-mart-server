import bcrypt from 'bcrypt';
import { query } from '../config/db';
import { env } from '../config/env';
import { logger } from '../config/logger';

interface ExistingAdminRow {
  id: string;
  email: string;
  role: string;
}

export async function seedAdmin(): Promise<void> {
  const existing = await query<ExistingAdminRow>(
    `
      SELECT id, email, role
      FROM users
      WHERE email = $1
      LIMIT 1
    `,
    [env.ADMIN_EMAIL],
  );

  const found = existing.rows[0];
  if (found) {
    if (found.role !== 'admin') {
      logger.warn(
        { email: env.ADMIN_EMAIL, existingRole: found.role },
        'Configured ADMIN_EMAIL already exists with a non-admin role; skipping auto-seed',
      );
      return;
    }

    logger.debug({ email: env.ADMIN_EMAIL }, 'Admin user already exists; skipping auto-seed');
    return;
  }

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, env.BCRYPT_SALT_ROUNDS);

  const inserted = await query<{ id: string; email: string }>(
    `
      INSERT INTO users (name, email, password_hash, role, is_active, is_verified)
      VALUES ($1, $2, $3, 'admin', TRUE, TRUE)
      ON CONFLICT (email) DO NOTHING
      RETURNING id, email
    `,
    [env.ADMIN_NAME, env.ADMIN_EMAIL, passwordHash],
  );

  if (inserted.rows[0]) {
    logger.info(
      { adminId: inserted.rows[0].id, email: inserted.rows[0].email },
      'Default admin user seeded successfully',
    );
  }
}
