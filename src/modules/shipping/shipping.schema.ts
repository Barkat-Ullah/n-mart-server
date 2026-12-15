import { z } from 'zod';

export const checkoutAddressSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  phone: z.string().trim().min(7, 'Phone number must be at least 7 characters').max(30),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(255)
    .pipe(z.email('Please provide a valid email address')),
  street: z.string().trim().min(2, 'Street address is required').max(255),
  city: z.string().trim().min(1, 'City is required').max(100),
  region: z.string().trim().min(1, 'Region is required').max(100),
  postalCode: z.string().trim().min(1, 'Postal code is required').max(30),
});

export const createShippingAddressBodySchema = checkoutAddressSchema.extend({
  label: z.string().trim().min(1).max(60).default('Home'),
  isDefault: z.boolean().default(false),
});

export const shippingAddressIdParamsSchema = z.object({
  id: z.uuid('Invalid shipping address ID format'),
});

export type CreateShippingAddressInput = z.infer<typeof createShippingAddressBodySchema>;

export const createShippingAddressSchema = {
  body: createShippingAddressBodySchema,
};

export const deleteShippingAddressSchema = {
  params: shippingAddressIdParamsSchema,
};
