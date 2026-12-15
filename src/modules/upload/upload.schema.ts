import { z } from 'zod';

export const uploadFolderSchema = z
  .enum(['products', 'categories', 'avatars', 'companies', 'general'])
  .default('general');

export const uploadImageQuerySchema = z.object({
  folder: uploadFolderSchema.optional(),
});

export const deleteImageBodySchema = z.object({
  publicId: z.string().trim().min(1, 'publicId is required').max(300, 'publicId is too long'),
});

export type UploadImageQuery = z.infer<typeof uploadImageQuerySchema>;
export type DeleteImageInput = z.infer<typeof deleteImageBodySchema>;

export const uploadImageSchema = {
  query: uploadImageQuerySchema,
};

export const deleteImageSchema = {
  body: deleteImageBodySchema,
};
