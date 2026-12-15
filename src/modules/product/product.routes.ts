import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware';
import { optionalProductMediaUpload } from '../../middlewares/upload.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { productController } from './product.controller';
import {
  createProductSchema,
  createReviewSchema,
  deleteProductSchema,
  getAllProductsSchema,
  getProductByIdSchema,
  getProductBySlugSchema,
  getReviewsSchema,
  updateProductSchema,
} from './product.schema';

const productRouter = Router();

productRouter.get('/', validate(getAllProductsSchema), productController.getAll);
productRouter.get(
  '/my',
  requireAuth,
  validate(getAllProductsSchema),
  productController.getMyProducts,
);
productRouter.get(
  '/manage',
  requireAuth,
  validate(getAllProductsSchema),
  productController.getManagedProducts,
);
productRouter.get('/slug/:slug', validate(getProductBySlugSchema), productController.getBySlug);
productRouter.get('/:id/reviews', validate(getReviewsSchema), productController.getReviews);
productRouter.post(
  '/:id/reviews',
  requireAuth,
  validate(createReviewSchema),
  productController.upsertReview,
);
productRouter.get('/:id', validate(getProductByIdSchema), productController.getById);

productRouter.post(
  '/',
  requireAuth,
  optionalProductMediaUpload(),
  validate(createProductSchema),
  productController.create,
);
productRouter.patch(
  '/:id',
  requireAuth,
  optionalProductMediaUpload(),
  validate(updateProductSchema),
  productController.update,
);
productRouter.delete('/:id', requireAuth, validate(deleteProductSchema), productController.remove);

export { productRouter };
