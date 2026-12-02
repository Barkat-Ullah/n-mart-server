export interface Category {
  id: string;
  title: string;
  slug: string;
  image: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  isDeleted: boolean;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCategoryData {
  title: string;
  slug: string;
  image: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  createdBy: string | null;
}

export interface UpdateCategoryData {
  title?: string;
  slug?: string;
  image?: string;
  description?: string | null;
  parentId?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface ListCategoriesFilters {
  page: number;
  limit: number;
  search?: string;
  parentId?: string;
  isActive?: boolean;
}

export interface CategoryPaginationMeta extends Record<string, unknown> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListCategoriesResult {
  categories: Category[];
  meta: CategoryPaginationMeta;
}

