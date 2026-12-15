import { z } from 'zod';

export const addCartItemBodySchema = z.object({
  productId: z.uuid('Invalid product ID format'),
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(99, 'Quantity cannot exceed 99')
    .default(1),
  selectedColor: z.string().trim().min(1).max(60).optional(),
});

export const updateCartItemBodySchema = z.object({
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(99, 'Quantity cannot exceed 99'),
});

export const cartItemIdParamsSchema = z.object({
  id: z.uuid('Invalid cart item ID format'),
});

export type AddCartItemInput = z.infer<typeof addCartItemBodySchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemBodySchema>;

export const addCartItemSchema = {
  body: addCartItemBodySchema,
};

export const updateCartItemSchema = {
  params: cartItemIdParamsSchema,
  body: updateCartItemBodySchema,
};

export const removeCartItemSchema = {
  params: cartItemIdParamsSchema,
};
