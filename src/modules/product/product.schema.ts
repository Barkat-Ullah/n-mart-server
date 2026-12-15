import { z } from 'zod';

const availabilityEnum = z.enum(['In Stock', 'Pre-Order', 'Upcoming']);

const sortByEnum = z.enum([
  'featured',
  'price-asc',
  'price-desc',
  'rating-desc',
  'title-asc',
  'newest',
]);

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Slug must be at least 2 characters')
  .max(220, 'Slug must be at most 220 characters')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug must contain only lowercase letters, numbers, and single hyphens',
  );

const urlSchema = z
  .string()
  .trim()
  .max(2048, 'Image URL must be at most 2048 characters')
  .pipe(z.url('Image must be a valid URL'));

const booleanFieldSchema = z.union([
  z.boolean(),
  z.enum(['true', 'false']).transform((value) => value === 'true'),
]);

const optionalNullablePriceSchema = z.preprocess((value) => {
  if (value === '' || value === null || value === undefined || value === 'null') {
    return null;
  }
  return value;
}, z.coerce.number().min(0, 'Old price must be 0 or greater').nullable());

const specItemSchema = z.object({
  label: z.string().trim().min(1, 'Spec label is required').max(100),
  value: z.string().trim().min(1, 'Spec value is required').max(255),
});

function parseStringArrayInput(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? item.trim() : item)).filter(Boolean);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => (typeof item === 'string' ? item.trim() : item))
            .filter(Boolean);
        }
      } catch {
        // Fall through to comma-splitting
      }
    }
    return trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return value;
}

function parseSpecsInput(value: unknown): unknown {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }
  return value;
}

const colorsArraySchema = z.preprocess(
  parseStringArrayInput,
  z.array(z.string().trim().min(1).max(60)).max(20, 'At most 20 colors are allowed'),
);

const imagesArraySchema = z.preprocess(
  parseStringArrayInput,
  z.array(urlSchema).max(10, 'At most 10 gallery images are allowed'),
);

const specsArraySchema = z.preprocess(
  parseSpecsInput,
  z.array(specItemSchema).max(30, 'At most 30 specifications are allowed'),
);

export const createProductBodySchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(200, 'Title must be at most 200 characters'),
  slug: slugSchema.optional(),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(5000, 'Description must be at most 5000 characters'),
  price: z.coerce.number().min(0, 'Price must be 0 or greater'),
  oldPrice: optionalNullablePriceSchema.optional(),
  categoryId: z.uuid('Invalid category ID format'),
  productType: z
    .string()
    .trim()
    .min(2, 'Product type must be at least 2 characters')
    .max(100, 'Product type must be at most 100 characters')
    .optional(),
  brand: z
    .string()
    .trim()
    .min(1, 'Brand is required')
    .max(100, 'Brand must be at most 100 characters'),
  availability: availabilityEnum.optional(),
  color: z.string().trim().min(1).max(60).optional(),
  colors: colorsArraySchema.optional(),
  stock: z.coerce
    .number()
    .int('Stock must be a whole number')
    .min(0, 'Stock cannot be negative')
    .default(0),
  sku: z
    .string()
    .trim()
    .min(2, 'SKU must be at least 2 characters')
    .max(80, 'SKU must be at most 80 characters')
    .optional(),
  specs: specsArraySchema.optional(),
  image: urlSchema,
  images: imagesArraySchema.optional(),
  imageAlt: z.string().trim().max(255).optional(),
  blendWhite: booleanFieldSchema.optional(),
  isFeatured: booleanFieldSchema.optional(),
  isFlashDeal: booleanFieldSchema.optional(),
  isActive: booleanFieldSchema.optional(),
});

export const updateProductBodySchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    slug: slugSchema.optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    price: z.coerce.number().min(0).optional(),
    oldPrice: optionalNullablePriceSchema.optional(),
    categoryId: z.uuid('Invalid category ID format').optional(),
    productType: z.string().trim().min(2).max(100).optional(),
    brand: z.string().trim().min(1).max(100).optional(),
    availability: availabilityEnum.optional(),
    color: z.string().trim().min(1).max(60).optional(),
    colors: colorsArraySchema.optional(),
    stock: z.coerce.number().int().min(0).optional(),
    sku: z.string().trim().min(2).max(80).optional(),
    specs: specsArraySchema.optional(),
    image: urlSchema.optional(),
    images: imagesArraySchema.optional(),
    imageAlt: z.string().trim().max(255).optional(),
    blendWhite: booleanFieldSchema.optional(),
    isFeatured: booleanFieldSchema.optional(),
    isFlashDeal: booleanFieldSchema.optional(),
    isActive: booleanFieldSchema.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one field must be provided to update',
  });

export const productIdParamsSchema = z.object({
  id: z.uuid('Invalid product ID format'),
});

export const productSlugParamsSchema = z.object({
  slug: z.string().trim().min(1, 'Product slug is required').max(220),
});

function parseOptionalCsv(value: unknown): string[] | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const parts = (Array.isArray(value) ? value : [value])
    .flatMap((item) => (typeof item === 'string' ? item.split(',') : []))
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : undefined;
}

const optionalQueryNumber = z.preprocess((value) => {
  if (value === '' || value === undefined || value === null) return undefined;
  return value;
}, z.coerce.number().min(0).optional());

const optionalQueryRating = z.preprocess((value) => {
  if (value === '' || value === undefined || value === null) return undefined;
  return value;
}, z.coerce.number().min(0).max(5).optional());

const optionalQueryBoolean = z.preprocess(
  (value) => {
    if (value === '' || value === undefined || value === null) return undefined;
    return value;
  },
  z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
);

export const getAllProductsQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit must be at most 100')
    .default(12),
  search: z
    .string()
    .trim()
    .max(160)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
  q: z
    .string()
    .trim()
    .max(160)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
  category: z
    .string()
    .trim()
    .max(140)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
  brand: z.preprocess(parseOptionalCsv, z.array(z.string()).optional()),
  brands: z.preprocess(parseOptionalCsv, z.array(z.string()).optional()),
  productType: z.preprocess(parseOptionalCsv, z.array(z.string()).optional()),
  productTypes: z.preprocess(parseOptionalCsv, z.array(z.string()).optional()),
  availability: z.preprocess(parseOptionalCsv, z.array(availabilityEnum).optional()),
  availabilities: z.preprocess(parseOptionalCsv, z.array(availabilityEnum).optional()),
  minPrice: optionalQueryNumber,
  maxPrice: optionalQueryNumber,
  minRating: optionalQueryRating,
  rating: optionalQueryRating,
  featured: optionalQueryBoolean,
  flashDeal: optionalQueryBoolean,
  isActive: optionalQueryBoolean,
  createdBy: z.uuid('Invalid creator ID format').optional(),
  sortBy: sortByEnum.default('featured'),
});

export const createReviewBodySchema = z.object({
  rating: z.coerce.number().int('Rating must be a whole number').min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(3, 'Review comment must be at least 3 characters')
    .max(2000, 'Review comment must be at most 2000 characters'),
});

export const getReviewsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateProductInput = z.infer<typeof createProductBodySchema>;
export type UpdateProductInput = z.infer<typeof updateProductBodySchema>;
export type GetAllProductsQuery = z.infer<typeof getAllProductsQuerySchema>;
export type CreateReviewInput = z.infer<typeof createReviewBodySchema>;
export type GetReviewsQuery = z.infer<typeof getReviewsQuerySchema>;

export const createProductSchema = {
  body: createProductBodySchema,
};

export const updateProductSchema = {
  params: productIdParamsSchema,
  body: updateProductBodySchema,
};

export const getProductByIdSchema = {
  params: productIdParamsSchema,
};

export const getProductBySlugSchema = {
  params: productSlugParamsSchema,
};

export const deleteProductSchema = {
  params: productIdParamsSchema,
};

export const getAllProductsSchema = {
  query: getAllProductsQuerySchema,
};

export const createReviewSchema = {
  params: productIdParamsSchema,
  body: createReviewBodySchema,
};

export const getReviewsSchema = {
  params: productIdParamsSchema,
  query: getReviewsQuerySchema,
};
