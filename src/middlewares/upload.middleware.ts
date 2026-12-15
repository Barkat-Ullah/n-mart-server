import type { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { ApiError } from '../utils/ApiError';
import { uploadImageBuffer, type UploadFolder } from '../utils/cloudinary';
import {
  buildPublicFileUrl,
  isAllowedResumeFile,
  MAX_RESUME_SIZE_BYTES,
  saveResumeBuffer,
} from '../utils/resumeStorage';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

const imageUploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 5,
  },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      callback(
        ApiError.badRequest('Unsupported file type. Allowed formats: JPEG, PNG, WebP, GIF, AVIF'),
      );
      return;
    }

    callback(null, true);
  },
});

export function uploadSingleImage(fieldName = 'image'): RequestHandler {
  return imageUploader.single(fieldName);
}

export function uploadMultipleImages(fieldName = 'images', maxCount = 5): RequestHandler {
  return imageUploader.array(fieldName, maxCount);
}

const resumeUploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (!isAllowedResumeFile(file.originalname, file.mimetype)) {
      callback(
        ApiError.badRequest('Unsupported CV/Resume format. Allowed formats: PDF, DOC, DOCX'),
      );
      return;
    }

    callback(null, true);
  },
});

export function uploadSingleResume(fieldName = 'resume'): RequestHandler {
  return resumeUploader.single(fieldName);
}

/**
 * Supports both application/json (resumeUrl string in req.body)
 * and multipart/form-data (resume file upload in fieldName -> saved to uploads/resumes).
 */
export function optionalResumeFileUpload(fieldName = 'resume'): RequestHandler {
  const singleMiddleware = resumeUploader.single(fieldName);

  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.is('multipart/form-data')) {
      next();
      return;
    }

    singleMiddleware(req, res, (multerErr: unknown) => {
      if (multerErr) {
        next(multerErr);
        return;
      }

      if (!req.file) {
        next();
        return;
      }

      void saveResumeBuffer(req.file.buffer, req.file.originalname, req.file.mimetype)
        .then((saved) => {
          const body = (req.body ?? {}) as Record<string, unknown>;
          body.resumeUrl = buildPublicFileUrl(req, saved.relativeUrl);
          body.resumeFileName = saved.originalName;
          req.body = body;
          next();
        })
        .catch((uploadErr: unknown) => {
          next(uploadErr);
        });
    });
  };
}

/**
 * Supports both application/json (URL string in req.body[fieldName])
 * and multipart/form-data (file upload in fieldName -> auto-uploaded to Cloudinary).
 */
export function optionalCloudImageUpload(
  fieldName = 'image',
  folder: UploadFolder = 'general',
): RequestHandler {
  const singleMiddleware = imageUploader.single(fieldName);

  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.is('multipart/form-data')) {
      next();
      return;
    }

    singleMiddleware(req, res, (multerErr: unknown) => {
      if (multerErr) {
        next(multerErr);
        return;
      }

      if (!req.file) {
        next();
        return;
      }

      void uploadImageBuffer(req.file.buffer, { folder })
        .then((uploaded) => {
          const body = (req.body ?? {}) as Record<string, unknown>;
          body[fieldName] = uploaded.url;
          req.body = body;
          next();
        })
        .catch((uploadErr: unknown) => {
          next(uploadErr);
        });
    });
  };
}

/**
 * Supports multipart/form-data on product create/update with:
 * - `image`: primary image file (1 max)
 * - `images`: optional gallery image files (up to 4)
 * Falls through untouched for application/json requests.
 */
export function optionalProductMediaUpload(): RequestHandler {
  const fieldsMiddleware = imageUploader.fields([
    { name: 'image', maxCount: 1 },
    { name: 'images', maxCount: 4 },
  ]);

  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.is('multipart/form-data')) {
      next();
      return;
    }

    fieldsMiddleware(req, res, (multerErr: unknown) => {
      if (multerErr) {
        next(multerErr);
        return;
      }

      const filesMap = (req.files ?? {}) as Record<string, Express.Multer.File[] | undefined>;
      const primaryFile = filesMap.image?.[0];
      const galleryFiles = filesMap.images ?? [];

      if (!primaryFile && galleryFiles.length === 0) {
        next();
        return;
      }

      void (async () => {
        const body = (req.body ?? {}) as Record<string, unknown>;

        if (primaryFile) {
          const uploadedPrimary = await uploadImageBuffer(primaryFile.buffer, {
            folder: 'products',
          });
          body.image = uploadedPrimary.url;
        }

        if (galleryFiles.length > 0) {
          const uploadedGallery = await Promise.all(
            galleryFiles.map((file) => uploadImageBuffer(file.buffer, { folder: 'products' })),
          );
          const galleryUrls = uploadedGallery.map((item) => item.url);

          const existingRaw = body.images;
          let existingUrls: string[] = [];
          if (Array.isArray(existingRaw)) {
            existingUrls = existingRaw.filter(
              (v): v is string => typeof v === 'string' && v.length > 0,
            );
          } else if (typeof existingRaw === 'string' && existingRaw.trim().length > 0) {
            try {
              const parsed: unknown = JSON.parse(existingRaw);
              if (Array.isArray(parsed)) {
                existingUrls = parsed.filter(
                  (v): v is string => typeof v === 'string' && v.length > 0,
                );
              } else {
                existingUrls = existingRaw
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
              }
            } catch {
              existingUrls = existingRaw
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
            }
          }

          body.images = [...existingUrls, ...galleryUrls];
        }

        req.body = body;
        next();
      })().catch((uploadErr: unknown) => {
        next(uploadErr);
      });
    });
  };
}
