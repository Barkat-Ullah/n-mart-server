import { query } from '../../config/db';
import type { Category, CreateCategoryData, UpdateCategoryData } from './category.types';

interface CategoryRow {
  id: string;
  title: string;
  slug: string;
  image: string;
  description: string | null;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
  is_deleted: boolean;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
}

interface CountRow {
  total: number;
}

const CATEGORY_COLUMNS = `
  id,
  title,
  slug,
  image,
  description,
  parent_id,
  sort_order,
  is_active,
  is_deleted,
  created_by,
  created_at,
  updated_at
`;

function mapCategoryRow(row: CategoryRow): Category {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    image: row.image,
    description: row.description,
    parentId: row.parent_id,
    sortOrder: row.sort_order,
    isActive: row.is_active,
    isDeleted: row.is_deleted,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const categoryRepository = {
  async create(data: CreateCategoryData): Promise<Category> {
    const result = await query<CategoryRow>(
      `
        INSERT INTO categories (
          title,
          slug,
          image,
          description,
          parent_id,
          sort_order,
          is_active,
          created_by
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING ${CATEGORY_COLUMNS}
      `,
      [
        data.title,
        data.slug,
        data.image,
        data.description,
        data.parentId,
        data.sortOrder,
        data.isActive,
        data.createdBy,
      ],
    );

    const row = result.rows[0];
    if (!row) {
      throw new Error('Failed to create category record');
    }

    return mapCategoryRow(row);
  },

  async findAll(filters: {
    limit: number;
    offset: number;
    search?: string;
    parentId?: string;
    isActive?: boolean;
  }): Promise<{ categories: Category[]; total: number }> {
    const conditions: string[] = ['is_deleted = FALSE'];
    const filterParams: unknown[] = [];

    if (filters.search !== undefined) {
      filterParams.push(`%${filters.search}%`);
      conditions.push(`title ILIKE $${filterParams.length}`);
    }

    if (filters.parentId !== undefined) {
      filterParams.push(filters.parentId);
      conditions.push(`parent_id = $${filterParams.length}`);
    }

    if (filters.isActive !== undefined) {
      filterParams.push(filters.isActive);
      conditions.push(`is_active = $${filterParams.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const limitParamIndex = filterParams.length + 1;
    const offsetParamIndex = filterParams.length + 2;

    const [rowsResult, countResult] = await Promise.all([
      query<CategoryRow>(
        `
          SELECT ${CATEGORY_COLUMNS}
          FROM categories
          ${whereClause}
          ORDER BY sort_order ASC, created_at DESC
          LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}
        `,
        [...filterParams, filters.limit, filters.offset],
      ),
      query<CountRow>(`SELECT COUNT(*)::int AS total FROM categories ${whereClause}`, filterParams),
    ]);

    const total = countResult.rows[0]?.total ?? 0;

    return {
      categories: rowsResult.rows.map(mapCategoryRow),
      total,
    };
  },

  async findById(id: string): Promise<Category | null> {
    const result = await query<CategoryRow>(
      `
        SELECT ${CATEGORY_COLUMNS}
        FROM categories
        WHERE id = $1 AND is_deleted = FALSE
        LIMIT 1
      `,
      [id],
    );

    const row = result.rows[0];
    return row ? mapCategoryRow(row) : null;
  },

  async update(id: string, data: UpdateCategoryData): Promise<Category | null> {
    const assignments: string[] = [];
    const params: unknown[] = [];

    const addField = (column: string, value: unknown): void => {
      params.push(value);
      assignments.push(`${column} = $${params.length}`);
    };

    if (data.title !== undefined) addField('title', data.title);
    if (data.slug !== undefined) addField('slug', data.slug);
    if (data.image !== undefined) addField('image', data.image);
    if (data.description !== undefined) addField('description', data.description);
    if (data.parentId !== undefined) addField('parent_id', data.parentId);
    if (data.sortOrder !== undefined) addField('sort_order', data.sortOrder);
    if (data.isActive !== undefined) addField('is_active', data.isActive);

    if (assignments.length === 0) {
      return this.findById(id);
    }

    params.push(id);
    const idParamIndex = params.length;

    const result = await query<CategoryRow>(
      `
        UPDATE categories
        SET ${assignments.join(', ')}
        WHERE id = $${idParamIndex} AND is_deleted = FALSE
        RETURNING ${CATEGORY_COLUMNS}
      `,
      params,
    );

    const row = result.rows[0];
    return row ? mapCategoryRow(row) : null;
  },

  async softDelete(id: string): Promise<boolean> {
    const result = await query<{ id: string }>(
      `
        UPDATE categories
        SET is_deleted = TRUE, is_active = FALSE
        WHERE id = $1 AND is_deleted = FALSE
        RETURNING id
      `,
      [id],
    );

    return (result.rowCount ?? 0) > 0;
  },
};

