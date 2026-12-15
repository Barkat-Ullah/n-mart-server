import { query } from '../../config/db';
import type { UserRole } from '../../types/express';
import type { ProductAvailability, ProductSpec } from '../product/product.types';
import type { WishlistItem } from './wishlist.types';

interface WishlistJoinedRow {
  id: string;
  product_id: string;
  created_at: Date;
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

function mapWishlistRow(row: WishlistJoinedRow): WishlistItem {
  return {
    id: row.id,
    productId: row.product_id,
    createdAt: row.created_at,
    product: {
      id: row.product_id,
      slug: row.p_slug,
      title: row.p_title,
      author: row.u_name,
      authorVerified: row.u_is_verified || row.u_role === 'admin',
      price: Number(row.p_price),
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
  };
}

export const wishlistRepository = {
  async findByUserId(userId: string): Promise<WishlistItem[]> {
    const result = await query<WishlistJoinedRow>(
      `
        SELECT
          w.id,
          w.product_id,
          w.created_at,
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
        FROM wishlists w
        INNER JOIN products p ON p.id = w.product_id
        INNER JOIN categories c ON c.id = p.category_id
        INNER JOIN users u ON u.id = p.created_by
        WHERE w.user_id = $1 AND p.is_deleted = FALSE
        ORDER BY w.created_at DESC
      `,
      [userId],
    );

    return result.rows.map(mapWishlistRow);
  },

  async findProductIdsByUserId(userId: string): Promise<string[]> {
    const result = await query<{ product_id: string }>(
      `
        SELECT w.product_id
        FROM wishlists w
        INNER JOIN products p ON p.id = w.product_id
        WHERE w.user_id = $1 AND p.is_deleted = FALSE
        ORDER BY w.created_at DESC
      `,
      [userId],
    );

    return result.rows.map((r) => r.product_id);
  },

  async exists(userId: string, productId: string): Promise<boolean> {
    const result = await query<{ id: string }>(
      'SELECT id FROM wishlists WHERE user_id = $1 AND product_id = $2 LIMIT 1',
      [userId, productId],
    );
    return (result.rowCount ?? 0) > 0;
  },

  async add(userId: string, productId: string): Promise<void> {
    await query(
      `
        INSERT INTO wishlists (user_id, product_id)
        VALUES ($1, $2)
        ON CONFLICT (user_id, product_id) DO NOTHING
      `,
      [userId, productId],
    );
  },

  async remove(userId: string, productId: string): Promise<boolean> {
    const result = await query<{ id: string }>(
      'DELETE FROM wishlists WHERE user_id = $1 AND product_id = $2 RETURNING id',
      [userId, productId],
    );
    return (result.rowCount ?? 0) > 0;
  },
};
