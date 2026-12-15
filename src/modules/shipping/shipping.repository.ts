import { query, withTransaction } from '../../config/db';
import type { CreateShippingAddressInput } from './shipping.schema';
import type { SavedShippingAddress } from './shipping.types';

interface ShippingAddressRow {
  id: string;
  user_id: string;
  label: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  street: string;
  city: string;
  region: string;
  postal_code: string;
  is_default: boolean;
  created_at: Date;
  updated_at: Date;
}

const COLUMNS = `
  id, user_id, label, first_name, last_name, phone, email,
  street, city, region, postal_code, is_default, created_at, updated_at
`;

function mapRow(row: ShippingAddressRow): SavedShippingAddress {
  return {
    id: row.id,
    userId: row.user_id,
    label: row.label,
    firstName: row.first_name,
    lastName: row.last_name,
    phone: row.phone,
    email: row.email,
    street: row.street,
    city: row.city,
    region: row.region,
    postalCode: row.postal_code,
    isDefault: row.is_default,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const shippingRepository = {
  async findByUserId(userId: string): Promise<SavedShippingAddress[]> {
    const result = await query<ShippingAddressRow>(
      `
        SELECT ${COLUMNS}
        FROM shipping_addresses
        WHERE user_id = $1
        ORDER BY is_default DESC, created_at DESC
      `,
      [userId],
    );

    return result.rows.map(mapRow);
  },

  async create(userId: string, input: CreateShippingAddressInput): Promise<SavedShippingAddress> {
    return withTransaction(async (client) => {
      if (input.isDefault) {
        await client.query(
          'UPDATE shipping_addresses SET is_default = FALSE WHERE user_id = $1 AND is_default = TRUE',
          [userId],
        );
      }

      const result = await client.query<ShippingAddressRow>(
        `
          INSERT INTO shipping_addresses (
            user_id, label, first_name, last_name, phone, email,
            street, city, region, postal_code, is_default
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          RETURNING ${COLUMNS}
        `,
        [
          userId,
          input.label,
          input.firstName,
          input.lastName,
          input.phone,
          input.email,
          input.street,
          input.city,
          input.region,
          input.postalCode,
          input.isDefault,
        ],
      );

      const row = result.rows[0];
      if (!row) {
        throw new Error('Failed to save shipping address');
      }

      return mapRow(row);
    });
  },

  async remove(id: string, userId: string): Promise<boolean> {
    const result = await query<{ id: string }>(
      'DELETE FROM shipping_addresses WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId],
    );
    return (result.rowCount ?? 0) > 0;
  },
};
