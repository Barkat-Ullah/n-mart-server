import { z } from 'zod';

const contactStatusEnum = z.enum(['new', 'read', 'replied', 'archived']);

export const createContactBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(120, 'Name must be at most 120 characters'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(255)
    .pipe(z.email('Please provide a valid email address')),
  phone: z
    .string()
    .trim()
    .max(30, 'Phone number must be at most 30 characters')
    .transform((v) => (v.length > 0 ? v : null))
    .nullable()
    .optional(),
  subject: z
    .string()
    .trim()
    .max(200, 'Subject must be at most 200 characters')
    .transform((v) => (v.length > 0 ? v : null))
    .nullable()
    .optional(),
  message: z
    .string()
    .trim()
    .min(10, 'Message must be at least 10 characters')
    .max(3000, 'Message must be at most 3000 characters'),
});

export const updateContactBodySchema = z
  .object({
    status: contactStatusEnum.optional(),
    adminNote: z
      .string()
      .trim()
      .max(2000, 'Admin note must be at most 2000 characters')
      .nullable()
      .optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'At least one field must be provided to update',
  });

export const contactIdParamsSchema = z.object({
  id: z.uuid('Invalid contact message ID format'),
});

export const listContactsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(15),
  status: contactStatusEnum.optional(),
  search: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v.length > 0 ? v : undefined))
    .optional(),
});

export type CreateContactInput = z.infer<typeof createContactBodySchema>;
export type UpdateContactInput = z.infer<typeof updateContactBodySchema>;
export type ListContactsQuery = z.infer<typeof listContactsQuerySchema>;

export const createContactSchema = {
  body: createContactBodySchema,
};

export const updateContactSchema = {
  params: contactIdParamsSchema,
  body: updateContactBodySchema,
};

export const getContactByIdSchema = {
  params: contactIdParamsSchema,
};

export const deleteContactSchema = {
  params: contactIdParamsSchema,
};

export const listContactsSchema = {
  query: listContactsQuerySchema,
};
