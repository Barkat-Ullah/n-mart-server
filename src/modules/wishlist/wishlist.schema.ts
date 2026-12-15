import { z } from 'zod';

export const wishlistProductParamsSchema = z.object({
  productId: z.uuid('Invalid product ID format'),
});

export const wishlistProductSchema = {
  params: wishlistProductParamsSchema,
};
