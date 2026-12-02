import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import {
  categoryIdParamsSchema,
  getAllCategoriesQuerySchema,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from './category.schema';
import { categoryService } from './category.service';

export const categoryController = {
  create: asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const input = req.body as CreateCategoryInput;
    const category = await categoryService.createCategory(input, req.user.id);
    sendSuccess(res, 201, 'Category created successfully', { category });
  }),

  getAll: asyncHandler(async (req, res) => {
    const query = getAllCategoriesQuerySchema.parse(req.query);
    const { categories, meta } = await categoryService.getAllCategories(query);
    sendSuccess(res, 200, 'Categories retrieved successfully', { categories }, meta);
  }),

  getById: asyncHandler(async (req, res) => {
    const { id } = categoryIdParamsSchema.parse(req.params);
    const category = await categoryService.getCategoryById(id);
    sendSuccess(res, 200, 'Category retrieved successfully', { category });
  }),

  update: asyncHandler(async (req, res) => {
    const { id } = categoryIdParamsSchema.parse(req.params);
    const input = req.body as UpdateCategoryInput;
    const category = await categoryService.updateCategory(id, input);
    sendSuccess(res, 200, 'Category updated successfully', { category });
  }),

  remove: asyncHandler(async (req, res) => {
    const { id } = categoryIdParamsSchema.parse(req.params);
    await categoryService.deleteCategory(id);
    sendSuccess(res, 200, 'Category deleted successfully', { id });
  }),
};

