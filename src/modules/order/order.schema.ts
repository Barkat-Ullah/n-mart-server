import { z } from 'zod';
import { checkoutAddressSchema } from '../shipping/shipping.schema';

const orderStatusEnum = z.enum([
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
]);

const paymentStatusEnum = z.enum(['pending', 'paid', 'failed', 'refunded']);

const orderItemInputSchema = z.object({
  productId: z.uuid('Invalid product ID format'),
  quantity: z.coerce.number().int().min(1).max(99),
  selectedColor: z.string().trim().min(1).max(60).optional(),
});

export const createOrderBodySchema = z.object({
  shippingMethod: z.enum(['free', 'regular', 'express']).default('free'),
  shippingAddress: checkoutAddressSchema,
  billingAddress: checkoutAddressSchema.optional(),
  sameAsShipping: z.boolean().default(false),
  paymentMethod: z.enum(['cod', 'online', 'pos']),
  paymentProvider: z.enum(['credit-card', 'paypal', 'neteller', 'others']).nullable().optional(),
  couponCode: z.string().trim().max(40).nullable().optional(),
  comment: z.string().trim().max(1000).nullable().optional(),
  items: z.array(orderItemInputSchema).max(50).optional(),
});

export const validateCouponBodySchema = z.object({
  code: z.string().trim().min(1, 'Coupon code is required').max(40),
  subtotal: z.coerce.number().min(0).optional(),
});

export const updateOrderStatusBodySchema = z.object({
  status: orderStatusEnum,
  paymentStatus: paymentStatusEnum.optional(),
});

export const orderIdParamsSchema = z.object({
  id: z.uuid('Invalid order ID format'),
});

export const listOrdersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  status: orderStatusEnum.optional(),
  search: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderBodySchema>;
export type ValidateCouponInput = z.infer<typeof validateCouponBodySchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusBodySchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;

export const createOrderSchema = {
  body: createOrderBodySchema,
};

export const validateCouponSchema = {
  body: validateCouponBodySchema,
};

export const updateOrderStatusSchema = {
  params: orderIdParamsSchema,
  body: updateOrderStatusBodySchema,
};

export const getOrderByIdSchema = {
  params: orderIdParamsSchema,
};

export const listOrdersSchema = {
  query: listOrdersQuerySchema,
};
