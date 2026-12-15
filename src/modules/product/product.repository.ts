import { query, withTransaction } from '../../config/db';
import type { UserRole } from '../../types/express';
import type {
  CreateProductData,
  ListProductsRepoFilters,
  Product,
  ProductAvailability,
  ProductManagementStats,
  ProductReview,
  ProductSortOption,
  ProductSpec,
  UpdateProductData,
} from './product.types';

interface ProductJoinedRow {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: string | number;
  old_price: string | number | null;
  category_id: string;
  category_title: string;
  category_slug: string;
  product_type: string;
  brand: string;
  availability: ProductAvailability;
  color: string;
  colors: string[];
  stock: number;
  sku: string;
  specs: ProductSpec[];
  image: string;
  images: string[];
  image_alt: string;
  blend_white: boolean;
  rating: string | number;
  review_count: number;
  is_featured: boolean;
  is_flash_deal: boolean;
  is_active: boolean;
  is_deleted: boolean;
  created_by: string;
  creator_name: string;
  creator_email: string;
  creator_role: UserRole;
  creator_is_verified: boolean;
  creator_avatar: string | null;
  created_at: Date;
  updated_at: Date;
}

interface ReviewJoinedRow {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  comment: string;
  user_name: string;
  user_avatar: string | null;
  user_is_verified: boolean;
  created_at: Date;
  updated_at: Date;
}

interface CountRow {
  total: number;
}

interface StatsRow {
  total_products: number;
  active_products: number;
  in_stock_products: number;
  low_stock_products: number;
  out_of_stock_products: number;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PRODUCT_SELECT = `
  SELECT
    p.id,
    p.title,
    p.slug,
    p.description,
    p.price,
    p.old_price,
    p.category_id,
    c.title AS category_title,
    c.slug AS category_slug,
    p.product_type,
    p.brand,
    p.availability,
    p.color,
    p.colors,
    p.stock,
    p.sku,
    p.specs,
    p.image,
    p.images,
    p.image_alt,
    p.blend_white,
    p.rating,
    p.review_count,
    p.is_featured,
    p.is_flash_deal,
    p.is_active,
    p.is_deleted,
    p.created_by,
    u.name AS creator_name,
    u.email AS creator_email,
    u.role AS creator_role,
    u.is_verified AS creator_is_verified,
    u.avatar AS creator_avatar,
    p.created_at,
    p.updated_at
  FROM products p
  INNER JOIN categories c ON c.id = p.category_id
  INNER JOIN users u ON u.id = p.created_by
`;

function mapProductRow(row: ProductJoinedRow): Product {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    price: Number(row.price),
    oldPrice: row.old_price !== null ? Number(row.old_price) : null,
    categoryId: row.category_id,
    category: {
      id: row.category_id,
      title: row.category_title,
      slug: row.category_slug,
    },
    productType: row.product_type,
    brand: row.brand,
    availability: row.availability,
    color: row.color,
    colors: Array.isArray(row.colors) ? row.colors : [],
    stock: row.stock,
    sku: row.sku,
    specs: Array.isArray(row.specs) ? row.specs : [],
    image: row.image,
    images: Array.isArray(row.images) ? row.images : [],
    imageAlt: row.image_alt,
    blendWhite: row.blend_white,
    rating: Number(row.rating),
    reviewCount: row.review_count,
    isFeatured: row.is_featured,
    isFlashDeal: row.is_flash_deal,
    isActive: row.is_active,
    isDeleted: row.is_deleted,
    createdBy: row.created_by,
    creator: {
      id: row.created_by,
      name: row.creator_name,
      email: row.creator_email,
      role: row.creator_role,
      isVerified: row.creator_is_verified,
      avatar: row.creator_avatar,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapReviewRow(row: ReviewJoinedRow): ProductReview {
  return {
    id: row.id,
    productId: row.product_id,
    userId: row.user_id,
    rating: Number(row.rating),
    comment: row.comment,
    user: {
      id: row.user_id,
      name: row.user_name,
      avatar: row.user_avatar,
      isVerified: row.user_is_verified,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function resolveOrderBy(sortBy: ProductSortOption): string {
  switch (sortBy) {
    case 'price-asc':
      return 'ORDER BY p.price ASC, p.created_at DESC';
    case 'price-desc':
      return 'ORDER BY p.price DESC, p.created_at DESC';
    case 'rating-desc':
      return 'ORDER BY p.rating DESC, p.review_count DESC, p.created_at DESC';
    case 'title-asc':
      return 'ORDER BY LOWER(p.title) ASC, p.created_at DESC';
    case 'newest':
      return 'ORDER BY p.created_at DESC';
    case 'featured':
    default:
      return 'ORDER BY p.is_featured DESC, p.rating DESC, p.created_at DESC';
  }
}

export const productRepository = {
  async create(data: CreateProductData): Promise<Product> {
    const inserted = await query<{ id: string }>(
      `
        INSERT INTO products (
          title,
          slug,
          description,
          price,
          old_price,
          category_id,
          product_type,
          brand,
          availability,
          color,
          colors,
          stock,
          sku,
          specs,
          image,
          images,
          image_alt,
          blend_white,
          is_featured,
          is_flash_deal,
          is_active,
          created_by
        )
        VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11,
          $12, $13, $14::jsonb, $15, $16, $17, $18, $19, $20, $21, $22
        )
        RETURNING id
      `,
      [
        data.title,
        data.slug,
        data.description,
        data.price,
        data.oldPrice,
        data.categoryId,
        data.productType,
        data.brand,
        data.availability,
        data.color,
        data.colors,
        data.stock,
        data.sku,
        JSON.stringify(data.specs),
        data.image,
        data.images,
        data.imageAlt,
        data.blendWhite,
        data.isFeatured,
        data.isFlashDeal,
        data.isActive,
        data.createdBy,
      ],
    );

    const id = inserted.rows[0]?.id;
    if (!id) {
      throw new Error('Failed to create product record');
    }

    const created = await this.findById(id);
    if (!created) {
      throw new Error('Failed to load created product record');
    }

    return created;
  },

  async findAll(filters: ListProductsRepoFilters): Promise<{ products: Product[]; total: number }> {
    const conditions: string[] = ['p.is_deleted = FALSE'];
    const params: unknown[] = [];

    if (filters.isActive !== undefined) {
      params.push(filters.isActive);
      conditions.push(`p.is_active = $${params.length}`);
    }

    if (filters.createdBy !== undefined) {
      params.push(filters.createdBy);
      conditions.push(`p.created_by = $${params.length}`);
    }

    if (filters.category !== undefined) {
      if (UUID_REGEX.test(filters.category)) {
        params.push(filters.category);
        conditions.push(`p.category_id = $${params.length}`);
      } else {
        params.push(filters.category.toLowerCase());
        conditions.push(
          `(LOWER(c.slug) = $${params.length} OR LOWER(c.title) = $${params.length})`,
        );
      }
    }

    if (filters.brands && filters.brands.length > 0) {
      params.push(filters.brands.map((b) => b.toLowerCase()));
      conditions.push(`LOWER(p.brand) = ANY($${params.length}::text[])`);
    }

    if (filters.productTypes && filters.productTypes.length > 0) {
      params.push(filters.productTypes.map((t) => t.toLowerCase()));
      conditions.push(`LOWER(p.product_type) = ANY($${params.length}::text[])`);
    }

    if (filters.availabilities && filters.availabilities.length > 0) {
      params.push(filters.availabilities);
      conditions.push(`p.availability = ANY($${params.length}::text[])`);
    }

    if (filters.minPrice !== undefined) {
      params.push(filters.minPrice);
      conditions.push(`p.price >= $${params.length}`);
    }

    if (filters.maxPrice !== undefined) {
      params.push(filters.maxPrice);
      conditions.push(`p.price <= $${params.length}`);
    }

    if (filters.minRating !== undefined) {
      params.push(filters.minRating);
      conditions.push(`p.rating >= $${params.length}`);
    }

    if (filters.featured !== undefined) {
      params.push(filters.featured);
      conditions.push(`p.is_featured = $${params.length}`);
    }

    if (filters.flashDeal !== undefined) {
      params.push(filters.flashDeal);
      conditions.push(`p.is_flash_deal = $${params.length}`);
    }

    if (filters.search !== undefined) {
      params.push(`%${filters.search}%`);
      const idx = params.length;
      conditions.push(
        `(p.title ILIKE $${idx} OR p.description ILIKE $${idx} OR p.brand ILIKE $${idx} OR p.sku ILIKE $${idx} OR p.product_type ILIKE $${idx} OR c.title ILIKE $${idx} OR u.name ILIKE $${idx})`,
      );
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const orderByClause = resolveOrderBy(filters.sortBy);
    const limitParamIndex = params.length + 1;
    const offsetParamIndex = params.length + 2;

    const [rowsResult, countResult] = await Promise.all([
      query<ProductJoinedRow>(
        `
          ${PRODUCT_SELECT}
          ${whereClause}
          ${orderByClause}
          LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}
        `,
        [...params, filters.limit, filters.offset],
      ),
      query<CountRow>(
        `
          SELECT COUNT(*)::int AS total
          FROM products p
          INNER JOIN categories c ON c.id = p.category_id
          INNER JOIN users u ON u.id = p.created_by
          ${whereClause}
        `,
        params,
      ),
    ]);

    const total = countResult.rows[0]?.total ?? 0;

    return {
      products: rowsResult.rows.map(mapProductRow),
      total,
    };
  },

  async getManagementStats(createdBy?: string): Promise<ProductManagementStats> {
    const params: unknown[] = [];
    let scopeCondition = 'WHERE is_deleted = FALSE';

    if (createdBy) {
      params.push(createdBy);
      scopeCondition += ` AND created_by = $${params.length}`;
    }

    const result = await query<StatsRow>(
      `
        SELECT
          COUNT(*)::int AS total_products,
          COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_products,
          COUNT(*) FILTER (WHERE stock > 0)::int AS in_stock_products,
          COUNT(*) FILTER (WHERE stock > 0 AND stock <= 5)::int AS low_stock_products,
          COUNT(*) FILTER (WHERE stock = 0)::int AS out_of_stock_products
        FROM products
        ${scopeCondition}
      `,
      params,
    );

    const row = result.rows[0];
    return {
      totalProducts: row?.total_products ?? 0,
      activeProducts: row?.active_products ?? 0,
      inStockProducts: row?.in_stock_products ?? 0,
      lowStockProducts: row?.low_stock_products ?? 0,
      outOfStockProducts: row?.out_of_stock_products ?? 0,
    };
  },

  async findById(id: string): Promise<Product | null> {
    const result = await query<ProductJoinedRow>(
      `
        ${PRODUCT_SELECT}
        WHERE p.id = $1 AND p.is_deleted = FALSE
        LIMIT 1
      `,
      [id],
    );

    const row = result.rows[0];
    return row ? mapProductRow(row) : null;
  },

  async findBySlug(slug: string): Promise<Product | null> {
    const result = await query<ProductJoinedRow>(
      `
        ${PRODUCT_SELECT}
        WHERE LOWER(p.slug) = LOWER($1) AND p.is_deleted = FALSE
        LIMIT 1
      `,
      [slug],
    );

    const row = result.rows[0];
    return row ? mapProductRow(row) : null;
  },

  async findRelated(
    productId: string,
    categoryId: string,
    brand: string,
    limit = 4,
  ): Promise<Product[]> {
    const result = await query<ProductJoinedRow>(
      `
        ${PRODUCT_SELECT}
        WHERE p.id <> $1 AND p.is_deleted = FALSE AND p.is_active = TRUE
        ORDER BY
          (CASE WHEN p.category_id = $2 THEN 0 ELSE 1 END) ASC,
          (CASE WHEN LOWER(p.brand) = LOWER($3) THEN 0 ELSE 1 END) ASC,
          p.rating DESC,
          p.created_at DESC
        LIMIT $4
      `,
      [productId, categoryId, brand, limit],
    );

    return result.rows.map(mapProductRow);
  },

  async update(id: string, data: UpdateProductData): Promise<Product | null> {
    const assignments: string[] = [];
    const params: unknown[] = [];

    const addField = (column: string, value: unknown, cast?: string): void => {
      params.push(value);
      assignments.push(`${column} = $${params.length}${cast ? `::${cast}` : ''}`);
    };

    if (data.title !== undefined) addField('title', data.title);
    if (data.slug !== undefined) addField('slug', data.slug);
    if (data.description !== undefined) addField('description', data.description);
    if (data.price !== undefined) addField('price', data.price);
    if (data.oldPrice !== undefined) addField('old_price', data.oldPrice);
    if (data.categoryId !== undefined) addField('category_id', data.categoryId);
    if (data.productType !== undefined) addField('product_type', data.productType);
    if (data.brand !== undefined) addField('brand', data.brand);
    if (data.availability !== undefined) addField('availability', data.availability);
    if (data.color !== undefined) addField('color', data.color);
    if (data.colors !== undefined) addField('colors', data.colors);
    if (data.stock !== undefined) addField('stock', data.stock);
    if (data.sku !== undefined) addField('sku', data.sku);
    if (data.specs !== undefined) addField('specs', JSON.stringify(data.specs), 'jsonb');
    if (data.image !== undefined) addField('image', data.image);
    if (data.images !== undefined) addField('images', data.images);
    if (data.imageAlt !== undefined) addField('image_alt', data.imageAlt);
    if (data.blendWhite !== undefined) addField('blend_white', data.blendWhite);
    if (data.isFeatured !== undefined) addField('is_featured', data.isFeatured);
    if (data.isFlashDeal !== undefined) addField('is_flash_deal', data.isFlashDeal);
    if (data.isActive !== undefined) addField('is_active', data.isActive);

    if (assignments.length === 0) {
      return this.findById(id);
    }

    params.push(id);
    const idParamIndex = params.length;

    const updated = await query<{ id: string }>(
      `
        UPDATE products
        SET ${assignments.join(', ')}
        WHERE id = $${idParamIndex} AND is_deleted = FALSE
        RETURNING id
      `,
      params,
    );

    if ((updated.rowCount ?? 0) === 0) {
      return null;
    }

    return this.findById(id);
  },

  async softDelete(id: string): Promise<boolean> {
    const result = await query<{ id: string }>(
      `
        UPDATE products
        SET is_deleted = TRUE, is_active = FALSE
        WHERE id = $1 AND is_deleted = FALSE
        RETURNING id
      `,
      [id],
    );

    return (result.rowCount ?? 0) > 0;
  },

  async findReviewsByProductId(
    productId: string,
    limit: number,
    offset: number,
  ): Promise<{ reviews: ProductReview[]; total: number }> {
    const [rowsResult, countResult] = await Promise.all([
      query<ReviewJoinedRow>(
        `
          SELECT
            r.id,
            r.product_id,
            r.user_id,
            r.rating,
            r.comment,
            u.name AS user_name,
            u.avatar AS user_avatar,
            u.is_verified AS user_is_verified,
            r.created_at,
            r.updated_at
          FROM product_reviews r
          INNER JOIN users u ON u.id = r.user_id
          WHERE r.product_id = $1
          ORDER BY r.created_at DESC
          LIMIT $2 OFFSET $3
        `,
        [productId, limit, offset],
      ),
      query<CountRow>('SELECT COUNT(*)::int AS total FROM product_reviews WHERE product_id = $1', [
        productId,
      ]),
    ]);

    return {
      reviews: rowsResult.rows.map(mapReviewRow),
      total: countResult.rows[0]?.total ?? 0,
    };
  },

  async upsertReview(
    productId: string,
    userId: string,
    rating: number,
    comment: string,
  ): Promise<{ review: ProductReview; rating: number; reviewCount: number }> {
    return withTransaction(async (client) => {
      const upserted = await client.query<{ id: string }>(
        `
          INSERT INTO product_reviews (product_id, user_id, rating, comment)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (product_id, user_id)
          DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment
          RETURNING id
        `,
        [productId, userId, rating, comment],
      );

      const reviewId = upserted.rows[0]?.id;
      if (!reviewId) {
        throw new Error('Failed to save review');
      }

      const aggResult = await client.query<{ avg_rating: string | number; total_reviews: number }>(
        `
          UPDATE products
          SET
            rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM product_reviews WHERE product_id = $1), 0),
            review_count = (SELECT COUNT(*)::int FROM product_reviews WHERE product_id = $1)
          WHERE id = $1
          RETURNING rating AS avg_rating, review_count AS total_reviews
        `,
        [productId],
      );

      const reviewResult = await client.query<ReviewJoinedRow>(
        `
          SELECT
            r.id,
            r.product_id,
            r.user_id,
            r.rating,
            r.comment,
            u.name AS user_name,
            u.avatar AS user_avatar,
            u.is_verified AS user_is_verified,
            r.created_at,
            r.updated_at
          FROM product_reviews r
          INNER JOIN users u ON u.id = r.user_id
          WHERE r.id = $1
          LIMIT 1
        `,
        [reviewId],
      );

      const reviewRow = reviewResult.rows[0];
      if (!reviewRow) {
        throw new Error('Failed to load saved review');
      }

      return {
        review: mapReviewRow(reviewRow),
        rating: Number(aggResult.rows[0]?.avg_rating ?? rating),
        reviewCount: aggResult.rows[0]?.total_reviews ?? 1,
      };
    });
  },
};
