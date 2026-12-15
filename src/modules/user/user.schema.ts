import { z } from 'zod';

const phoneSchema = z
  .string()
  .trim()
  .min(7, 'Phone number must be at least 7 characters')
  .max(30, 'Phone number must be at most 30 characters')
  .nullable();

const avatarSchema = z
  .string()
  .trim()
  .max(2048, 'Avatar URL must be at most 2048 characters')
  .pipe(z.url('Avatar must be a valid URL'))
  .nullable();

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

export const updateProfileBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(120, 'Name must be at most 120 characters')
      .optional(),
    phone: phoneSchema.optional(),
    avatar: avatarSchema.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'At least one field must be provided to update',
  });

export type UpdateProfileInput = z.infer<typeof updateProfileBodySchema>;

export const getAllUsersSchema = {
  query: getAllUsersQuerySchema,
};

export const getUserByIdSchema = {
  params: getUserByIdParamsSchema,
};

export const updateProfileSchema = {
  body: updateProfileBodySchema,
};
