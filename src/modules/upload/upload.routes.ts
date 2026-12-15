import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware';
import {
  uploadMultipleImages,
  uploadSingleImage,
  uploadSingleResume,
} from '../../middlewares/upload.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { uploadController } from './upload.controller';
import { deleteImageSchema, uploadImageSchema } from './upload.schema';

const uploadRouter = Router();

uploadRouter.post(
  '/image',
  requireAuth,
  validate(uploadImageSchema),
  uploadSingleImage('image'),
  uploadController.uploadSingle,
);

uploadRouter.post(
  '/images',
  requireAuth,
  validate(uploadImageSchema),
  uploadMultipleImages('images', 5),
  uploadController.uploadMultiple,
);

uploadRouter.delete(
  '/image',
  requireAuth,
  validate(deleteImageSchema),
  uploadController.deleteImage,
);

uploadRouter.post(
  '/resume',
  requireAuth,
  uploadSingleResume('resume'),
  uploadController.uploadResume,
);

uploadRouter.get('/resumes/:filename', uploadController.serveResume);

export { uploadRouter };
