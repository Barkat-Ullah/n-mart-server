import { ApiError } from '../../utils/ApiError';
import { categoryRepository } from './category.repository';
import type {
  CreateCategoryInput,
  GetAllCategoriesQuery,
  UpdateCategoryInput,
} from './category.schema';
import type { Category, ListCategoriesResult, UpdateCategoryData } from './category.types';

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const categoryService = {
  async createCategory(input: CreateCategoryInput, createdBy: string): Promise<Category> {
    const slug = input.slug ?? generateSlug(input.title);
    if (!slug) {
      throw ApiError.badRequest('Unable to generate a valid slug from the provided title');
    }

    if (input.parentId) {
      const parentCategory = await categoryRepository.findById(input.parentId);
      if (!parentCategory) {
        throw ApiError.badRequest('Parent category does not exist');
      }
    }

    return categoryRepository.create({
      title: input.title,
      slug,
      image: input.image,
      description: input.description ?? null,
      parentId: input.parentId ?? null,
      sortOrder: input.sortOrder ?? 0,
      isActive: input.isActive ?? true,
      createdBy,
    });
  },

  async getAllCategories(query: GetAllCategoriesQuery): Promise<ListCategoriesResult> {
    const offset = (query.page - 1) * query.limit;
    const { categories, total } = await categoryRepository.findAll({
      limit: query.limit,
      offset,
      search: query.search,
      parentId: query.parentId,
      isActive: query.isActive,
    });

    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

    return {
      categories,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  },

  async getCategoryById(id: string): Promise<Category> {
    const category = await categoryRepository.findById(id);
    if (!category) {
      throw ApiError.notFound('Category not found');
    }

    return category;
  },

  async updateCategory(id: string, input: UpdateCategoryInput): Promise<Category> {
    const existing = await categoryRepository.findById(id);
    if (!existing) {
      throw ApiError.notFound('Category not found');
    }

    if (input.parentId === id) {
      throw ApiError.badRequest('A category cannot be its own parent');
    }

    if (input.parentId) {
      const parentCategory = await categoryRepository.findById(input.parentId);
      if (!parentCategory) {
        throw ApiError.badRequest('Parent category does not exist');
      }
    }

    const updateData: UpdateCategoryData = {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.image !== undefined ? { image: input.image } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    };

    const updated = await categoryRepository.update(id, updateData);
    if (!updated) {
      throw ApiError.notFound('Category not found');
    }

    return updated;
  },

  async deleteCategory(id: string): Promise<void> {
    const deleted = await categoryRepository.softDelete(id);
    if (!deleted) {
      throw ApiError.notFound('Category not found');
    }
  },
};

