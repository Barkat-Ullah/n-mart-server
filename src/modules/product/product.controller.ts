import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import {
  getAllProductsQuerySchema,
  getReviewsQuerySchema,
  productIdParamsSchema,
  productSlugParamsSchema,
  type CreateProductInput,
  type CreateReviewInput,
  type UpdateProductInput,
} from './product.schema';
import { productService } from './product.service';

export const productController = {
  create: asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const input = req.body as CreateProductInput;
    const product = await productService.createProduct(input, req.user);
    sendSuccess(res, 201, 'Product created successfully', { product });
  }),

  getAll: asyncHandler(async (req, res) => {
    const query = getAllProductsQuerySchema.parse(req.query);
    const { products, meta } = await productService.getAllProducts(query, {
      forceActiveOnly: query.isActive === undefined ? true : false,
    });
    sendSuccess(res, 200, 'Products retrieved successfully', { products }, meta);
  }),

  getMyProducts: asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const query = getAllProductsQuerySchema.parse(req.query);
    const { products, meta } = await productService.getAllProducts(query, {
      forceActiveOnly: false,
      forceCreatedBy: req.user.id,
    });
    sendSuccess(res, 200, 'Your products retrieved successfully', { products }, meta);
  }),

  getManagedProducts: asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const query = getAllProductsQuerySchema.parse(req.query);
    const { products, stats, meta } = await productService.getManagedProducts(query, req.user);
    sendSuccess(res, 200, 'Managed products retrieved successfully', { products, stats }, meta);
  }),

  getBySlug: asyncHandler(async (req, res) => {
    const { slug } = productSlugParamsSchema.parse(req.params);
    const result = await productService.getProductBySlug(slug);
    sendSuccess(res, 200, 'Product retrieved successfully', result);
  }),

  getById: asyncHandler(async (req, res) => {
    const { id } = productIdParamsSchema.parse(req.params);
    const result = await productService.getProductById(id);
    sendSuccess(res, 200, 'Product retrieved successfully', result);
  }),

  update: asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const { id } = productIdParamsSchema.parse(req.params);
    const input = req.body as UpdateProductInput;
    const product = await productService.updateProduct(id, input, req.user);
    sendSuccess(res, 200, 'Product updated successfully', { product });
  }),

  remove: asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const { id } = productIdParamsSchema.parse(req.params);
    await productService.deleteProduct(id, req.user);
    sendSuccess(res, 200, 'Product deleted successfully', { id });
  }),

  getReviews: asyncHandler(async (req, res) => {
    const { id } = productIdParamsSchema.parse(req.params);
    const query = getReviewsQuerySchema.parse(req.query);
    const { reviews, meta } = await productService.getProductReviews(id, query);
    sendSuccess(res, 200, 'Product reviews retrieved successfully', { reviews }, meta);
  }),

  upsertReview: asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const { id } = productIdParamsSchema.parse(req.params);
    const input = req.body as CreateReviewInput;
    const result = await productService.addOrUpdateReview(id, input, req.user);
    sendSuccess(res, 201, 'Product review saved successfully', result);
  }),
};
