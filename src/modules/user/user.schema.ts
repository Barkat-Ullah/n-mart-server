import { z } from 'zod';

export const getAllUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1')
    .max(100, 'Limit must be at most 100')
    .default(20),
});

export const getUserByIdParamsSchema = z.object({
  id: z.uuid('Invalid user ID format'),
});

export const getAllUsersSchema = {
  query: getAllUsersQuerySchema,
};

export const getUserByIdSchema = {
  params: getUserByIdParamsSchema,
};

