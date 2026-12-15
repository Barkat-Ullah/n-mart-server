import { query } from '../../config/db';
import type {
  ContactMessage,
  ContactMessageStatus,
  ContactStats,
  CreateContactMessageData,
  UpdateContactMessageData,
} from './contact.types';

interface ContactRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  status: ContactMessageStatus;
  admin_note: string | null;
  user_id: string | null;
  created_at: Date;
  updated_at: Date;
}

interface CountRow {
  total: number;
}

interface StatsRow {
  total: number;
  new_count: number;
  read_count: number;
  replied_count: number;
  archived_count: number;
}

const COLUMNS = `
  id, name, email, phone, subject, message, status,
  admin_note, user_id, created_at, updated_at
`;

function mapContactRow(row: ContactRow): ContactMessage {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    subject: row.subject,
    message: row.message,
    status: row.status,
    adminNote: row.admin_note,
    userId: row.user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const contactRepository = {
  async create(data: CreateContactMessageData): Promise<ContactMessage> {
    const result = await query<ContactRow>(
      `
        INSERT INTO contact_messages (name, email, phone, subject, message, user_id)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING ${COLUMNS}
      `,
      [data.name, data.email, data.phone, data.subject, data.message, data.userId],
    );

    const row = result.rows[0];
    if (!row) {
      throw new Error('Failed to save contact message');
    }

    return mapContactRow(row);
  },

  async findAll(filters: {
    status?: ContactMessageStatus;
    search?: string;
    limit: number;
    offset: number;
  }): Promise<{ contacts: ContactMessage[]; total: number }> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters.status) {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }

    if (filters.search) {
      params.push(`%${filters.search}%`);
      const idx = params.length;
      conditions.push(
        `(name ILIKE $${idx} OR email ILIKE $${idx} OR COALESCE(subject, '') ILIKE $${idx} OR message ILIKE $${idx})`,
      );
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limitIdx = params.length + 1;
    const offsetIdx = params.length + 2;

    const [rowsResult, countResult] = await Promise.all([
      query<ContactRow>(
        `
          SELECT ${COLUMNS}
          FROM contact_messages
          ${whereClause}
          ORDER BY created_at DESC
          LIMIT $${limitIdx} OFFSET $${offsetIdx}
        `,
        [...params, filters.limit, filters.offset],
      ),
      query<CountRow>(`SELECT COUNT(*)::int AS total FROM contact_messages ${whereClause}`, params),
    ]);

    return {
      contacts: rowsResult.rows.map(mapContactRow),
      total: countResult.rows[0]?.total ?? 0,
    };
  },

  async getStats(): Promise<ContactStats> {
    const result = await query<StatsRow>(
      `
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE status = 'new')::int AS new_count,
          COUNT(*) FILTER (WHERE status = 'read')::int AS read_count,
          COUNT(*) FILTER (WHERE status = 'replied')::int AS replied_count,
          COUNT(*) FILTER (WHERE status = 'archived')::int AS archived_count
        FROM contact_messages
      `,
    );

    const row = result.rows[0];
    return {
      total: row?.total ?? 0,
      newCount: row?.new_count ?? 0,
      readCount: row?.read_count ?? 0,
      repliedCount: row?.replied_count ?? 0,
      archivedCount: row?.archived_count ?? 0,
    };
  },

  async findById(id: string): Promise<ContactMessage | null> {
    const result = await query<ContactRow>(
      `SELECT ${COLUMNS} FROM contact_messages WHERE id = $1 LIMIT 1`,
      [id],
    );
    const row = result.rows[0];
    return row ? mapContactRow(row) : null;
  },

  async update(id: string, data: UpdateContactMessageData): Promise<ContactMessage | null> {
    const assignments: string[] = [];
    const params: unknown[] = [];

    if (data.status !== undefined) {
      params.push(data.status);
      assignments.push(`status = $${params.length}`);
    }
    if (data.adminNote !== undefined) {
      params.push(data.adminNote);
      assignments.push(`admin_note = $${params.length}`);
    }

    if (assignments.length === 0) {
      return this.findById(id);
    }

    params.push(id);
    const idIdx = params.length;

    const result = await query<ContactRow>(
      `
        UPDATE contact_messages
        SET ${assignments.join(', ')}
        WHERE id = $${idIdx}
        RETURNING ${COLUMNS}
      `,
      params,
    );

    const row = result.rows[0];
    return row ? mapContactRow(row) : null;
  },

  async remove(id: string): Promise<boolean> {
    const result = await query<{ id: string }>(
      'DELETE FROM contact_messages WHERE id = $1 RETURNING id',
      [id],
    );
    return (result.rowCount ?? 0) > 0;
  },
};
