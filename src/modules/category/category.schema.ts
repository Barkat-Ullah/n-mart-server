import { z } from 'zod';

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug must be at least 2 characters')
  .max(140, 'Slug must be at most 140 characters')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must contain only lowercase letters, numbers, and single hyphens',
  );

const titleSchema = z
  .string()
  .trim()
  .min(2, 'Title must be at least 2 characters')
  .max(120, 'Title must be at most 120 characters');

const imageSchema = z
  .string()
  .trim()
  .max(2048, 'Image URL must be at most 2048 characters')
  .pipe(z.url('Image must be a valid URL'));

const descriptionSchema = z
  .string()
  .trim()
  .max(500, 'Description must be at most 500 characters')
  .nullable();

const parentIdSchema = z.uuid('Invalid parent category ID format').nullable();

const sortOrderSchema = z.coerce.number().int().min(0, 'Sort order must be 0 or greater');

const booleanFieldSchema = z.union([
  z.boolean(),
  z.enum(['true', 'false']).transform((value) => value === 'true'),
]);

export const createCategoryBodySchema = z.object({
  title: titleSchema,
  slug: slugSchema.optional(),
  image: imageSchema,
  description: descriptionSchema.optional(),
  parentId: parentIdSchema.optional(),
  sortOrder: sortOrderSchema.optional(),
  isActive: booleanFieldSchema.optional(),
});

export const updateCategoryBodySchema = z
  .object({
    title: titleSchema.optional(),
    slug: slugSchema.optional(),
    image: imageSchema.optional(),
    description: descriptionSchema.optional(),
    parentId: parentIdSchema.optional(),
    sortOrder: sortOrderSchema.optional(),
    isActive: booleanFieldSchema.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one field must be provided to update',
  });

export const categoryIdParamsSchema = z.object({
  id: z.uuid('Invalid category ID format'),
});

export const getAllCategoriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit must be at most 100')
    .default(20),
  search: z
    .string()
    .trim()
    .max(120, 'Search term must be at most 120 characters')
    .transform((value) => (value.length > 0 ? value : undefined))
    .optional(),
  parentId: z.uuid('Invalid parent category ID format').optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategoryBodySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategoryBodySchema>;
export type GetAllCategoriesQuery = z.infer<typeof getAllCategoriesQuerySchema>;

export const createCategorySchema = {
  body: createCategoryBodySchema,
};

export const updateCategorySchema = {
  params: categoryIdParamsSchema,
  body: updateCategoryBodySchema,
};

export const getCategoryByIdSchema = {
  params: categoryIdParamsSchema,
};

export const deleteCategorySchema = {
  params: categoryIdParamsSchema,
};

export const getAllCategoriesSchema = {
  query: getAllCategoriesQuerySchema,
};
