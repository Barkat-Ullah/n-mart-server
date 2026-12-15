import type { PoolClient } from 'pg';
import { query } from '../../config/db';
import type { UserRole } from '../../types/express';
import type { ProductAvailability, ProductSpec } from '../product/product.types';
import type { CartItem } from './cart.types';

interface CartJoinedRow {
  id: string;
  product_id: string;
  selected_color: string;
  quantity: number;
  created_at: Date;
  updated_at: Date;
  p_slug: string;
  p_title: string;
  p_price: string | number;
  p_old_price: string | number | null;
  p_rating: string | number;
  p_review_count: number;
  p_description: string;
  c_title: string;
  p_product_type: string;
  p_brand: string;
  p_availability: ProductAvailability;
  p_color: string;
  p_colors: string[];
  p_stock: number;
  p_sku: string;
  p_specs: ProductSpec[];
  p_image: string;
  p_image_alt: string;
  p_blend_white: boolean;
  p_is_active: boolean;
  u_name: string;
  u_role: UserRole;
  u_is_verified: boolean;
}

const CART_SELECT = `
  SELECT
    ci.id,
    ci.product_id,
    ci.selected_color,
    ci.quantity,
    ci.created_at,
    ci.updated_at,
    p.slug AS p_slug,
    p.title AS p_title,
    p.price AS p_price,
    p.old_price AS p_old_price,
    p.rating AS p_rating,
    p.review_count AS p_review_count,
    p.description AS p_description,
    c.title AS c_title,
    p.product_type AS p_product_type,
    p.brand AS p_brand,
    p.availability AS p_availability,
    p.color AS p_color,
    p.colors AS p_colors,
    p.stock AS p_stock,
    p.sku AS p_sku,
    p.specs AS p_specs,
    p.image AS p_image,
    p.image_alt AS p_image_alt,
    p.blend_white AS p_blend_white,
    p.is_active AS p_is_active,
    u.name AS u_name,
    u.role AS u_role,
    u.is_verified AS u_is_verified
  FROM cart_items ci
  INNER JOIN products p ON p.id = ci.product_id
  INNER JOIN categories c ON c.id = p.category_id
  INNER JOIN users u ON u.id = p.created_by
`;

function mapCartRow(row: CartJoinedRow): CartItem {
  const unitPrice = Number(row.p_price);
  return {
    id: row.id,
    productId: row.product_id,
    selectedColor: row.selected_color,
    quantity: row.quantity,
    lineTotal: Number((unitPrice * row.quantity).toFixed(2)),
    product: {
      id: row.product_id,
      slug: row.p_slug,
      title: row.p_title,
      author: row.u_name,
      authorVerified: row.u_is_verified || row.u_role === 'admin',
      price: unitPrice,
      oldPrice: row.p_old_price !== null ? Number(row.p_old_price) : null,
      rating: Number(row.p_rating),
      reviewCount: row.p_review_count,
      description: row.p_description,
      category: row.c_title,
      productType: row.p_product_type,
      brand: row.p_brand,
      availability: row.p_availability,
      color: row.p_color,
      colors: Array.isArray(row.p_colors) ? row.p_colors : [],
      stock: row.p_stock,
      sku: row.p_sku,
      specs: Array.isArray(row.p_specs) ? row.p_specs : [],
      image: row.p_image,
      imageAlt: row.p_image_alt,
      blendWhite: row.p_blend_white,
      isActive: row.p_is_active,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const cartRepository = {
  async findByUserId(userId: string): Promise<CartItem[]> {
    const result = await query<CartJoinedRow>(
      `
        ${CART_SELECT}
        WHERE ci.user_id = $1 AND p.is_deleted = FALSE
        ORDER BY ci.created_at DESC
      `,
      [userId],
    );

    return result.rows.map(mapCartRow);
  },

  async findItemById(id: string, userId: string): Promise<CartItem | null> {
    const result = await query<CartJoinedRow>(
      `
        ${CART_SELECT}
        WHERE ci.id = $1 AND ci.user_id = $2 AND p.is_deleted = FALSE
        LIMIT 1
      `,
      [id, userId],
    );

    const row = result.rows[0];
    return row ? mapCartRow(row) : null;
  },

  async findByUserProductColor(
    userId: string,
    productId: string,
    selectedColor: string,
  ): Promise<{ id: string; quantity: number } | null> {
    const result = await query<{ id: string; quantity: number }>(
      `
        SELECT id, quantity
        FROM cart_items
        WHERE user_id = $1 AND product_id = $2 AND LOWER(selected_color) = LOWER($3)
        LIMIT 1
      `,
      [userId, productId, selectedColor],
    );

    return result.rows[0] ?? null;
  },

  async insertItem(
    userId: string,
    productId: string,
    selectedColor: string,
    quantity: number,
  ): Promise<string> {
    const result = await query<{ id: string }>(
      `
        INSERT INTO cart_items (user_id, product_id, selected_color, quantity)
        VALUES ($1, $2, $3, $4)
        RETURNING id
      `,
      [userId, productId, selectedColor, quantity],
    );

    const id = result.rows[0]?.id;
    if (!id) {
      throw new Error('Failed to add item to cart');
    }
    return id;
  },

  async updateQuantity(id: string, userId: string, quantity: number): Promise<boolean> {
    const result = await query<{ id: string }>(
      `
        UPDATE cart_items
        SET quantity = $1
        WHERE id = $2 AND user_id = $3
        RETURNING id
      `,
      [quantity, id, userId],
    );

    return (result.rowCount ?? 0) > 0;
  },

  async deleteItem(id: string, userId: string): Promise<boolean> {
    const result = await query<{ id: string }>(
      `
        DELETE FROM cart_items
        WHERE id = $1 AND user_id = $2
        RETURNING id
      `,
      [id, userId],
    );

    return (result.rowCount ?? 0) > 0;
  },

  async clearByUserId(userId: string, client?: PoolClient): Promise<void> {
    const sql = 'DELETE FROM cart_items WHERE user_id = $1';
    if (client) {
      await client.query(sql, [userId]);
    } else {
      await query(sql, [userId]);
    }
  },
};
