import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { optionalCloudImageUpload } from '../../middlewares/upload.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { categoryController } from './category.controller';
import {
  createCategorySchema,
  deleteCategorySchema,
  getAllCategoriesSchema,
  getCategoryByIdSchema,
  updateCategorySchema,
} from './category.schema';

const categoryRouter = Router();

categoryRouter.get('/', validate(getAllCategoriesSchema), categoryController.getAll);
categoryRouter.get('/:id', validate(getCategoryByIdSchema), categoryController.getById);
categoryRouter.post(
  '/',
  requireAuth,
  requireRole('admin'),
  optionalCloudImageUpload('image', 'categories'),
  validate(createCategorySchema),
  categoryController.create,
);
categoryRouter.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  optionalCloudImageUpload('image', 'categories'),
  validate(updateCategorySchema),
  categoryController.update,
);
categoryRouter.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate(deleteCategorySchema),
  categoryController.remove,
);

export { categoryRouter };
