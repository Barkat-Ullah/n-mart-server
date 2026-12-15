import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { env } from '../config/env';
import { ApiError } from './ApiError';

export type UploadFolder = 'products' | 'categories' | 'avatars' | 'companies' | 'general';

export interface UploadedImageResult {
  url: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
}

let isConfigured = false;

function ensureCloudinaryConfigured(): void {
  if (isConfigured) {
    return;
  }

  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new ApiError(503, 'Cloudinary image upload service is not configured');
  }

  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  isConfigured = true;
}

export async function uploadImageBuffer(
  buffer: Buffer,
  options?: { folder?: UploadFolder; publicId?: string },
): Promise<UploadedImageResult> {
  ensureCloudinaryConfigured();

  const folder = `nmart/${options?.folder ?? 'general'}`;

  const result = await new Promise<UploadApiResponse>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        ...(options?.publicId ? { public_id: options.publicId } : {}),
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, uploadResult) => {
        if (error || !uploadResult) {
          reject(new ApiError(502, error?.message || 'Failed to upload image to Cloudinary'));
          return;
        }
        resolve(uploadResult);
      },
    );

    uploadStream.end(buffer);
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    format: result.format,
    bytes: result.bytes,
  };
}

export async function deleteImageFromCloudinary(publicId: string): Promise<boolean> {
  ensureCloudinaryConfigured();

  if (!publicId.startsWith('nmart/')) {
    throw ApiError.badRequest('Invalid image publicId');
  }

  const response = (await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
  })) as { result?: string };

  return response.result === 'ok';
}
