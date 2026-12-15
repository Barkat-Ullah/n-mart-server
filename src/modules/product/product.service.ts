import crypto from 'node:crypto';
import type { AuthenticatedUser } from '../../types/express';
import { ApiError } from '../../utils/ApiError';
import { categoryRepository } from '../category/category.repository';
import { productRepository } from './product.repository';
import type {
  CreateProductInput,
  CreateReviewInput,
  GetAllProductsQuery,
  GetReviewsQuery,
  UpdateProductInput,
} from './product.schema';
import type {
  ListProductsResult,
  ListReviewsResult,
  ManageProductsResult,
  Product,
  ProductReview,
  UpdateProductData,
} from './product.types';

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function generateSku(brand: string): string {
  const prefix = brand
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3)
    .padEnd(3, 'X');
  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `NCM-${prefix}-${randomSuffix}`;
}

function mergeArrayFilter(first?: string[], second?: string[]): string[] | undefined {
  const combined = [...(first ?? []), ...(second ?? [])];
  if (combined.length === 0) return undefined;
  return Array.from(new Set(combined));
}

export const productService = {
  async createProduct(input: CreateProductInput, creator: AuthenticatedUser): Promise<Product> {
    const category = await categoryRepository.findById(input.categoryId);
    if (!category) {
      throw ApiError.badRequest('Selected category does not exist');
    }

    const baseSlug = input.slug ?? generateSlug(input.title);
    if (!baseSlug) {
      throw ApiError.badRequest('Unable to generate a valid slug from the provided title');
    }

    let slug = baseSlug;
    if (!input.slug) {
      const existingBySlug = await productRepository.findBySlug(slug);
      if (existingBySlug) {
        slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
      }
    }

    if (input.oldPrice !== undefined && input.oldPrice !== null && input.oldPrice < input.price) {
      throw ApiError.badRequest('Old price must be greater than or equal to current price');
    }

    const primaryColor = input.color ?? input.colors?.[0] ?? 'Default';
    const colorsList =
      input.colors && input.colors.length > 0
        ? Array.from(new Set([primaryColor, ...input.colors]))
        : [primaryColor];

    const sku = (input.sku ?? generateSku(input.brand)).toUpperCase();
    const isAdmin = creator.role === 'admin';

    return productRepository.create({
      title: input.title,
      slug,
      description: input.description,
      price: input.price,
      oldPrice: input.oldPrice ?? null,
      categoryId: input.categoryId,
      productType: input.productType ?? 'General',
      brand: input.brand,
      availability: input.availability ?? (input.stock > 0 ? 'In Stock' : 'Pre-Order'),
      color: primaryColor,
      colors: colorsList,
      stock: input.stock,
      sku,
      specs: input.specs ?? [],
      image: input.image,
      images: input.images ?? [],
      imageAlt: input.imageAlt || input.title,
      blendWhite: input.blendWhite ?? false,
      isFeatured: isAdmin ? (input.isFeatured ?? false) : false,
      isFlashDeal: isAdmin ? (input.isFlashDeal ?? false) : false,
      isActive: input.isActive ?? true,
      createdBy: creator.id,
    });
  },

  async getAllProducts(
    query: GetAllProductsQuery,
    options?: { forceActiveOnly?: boolean; forceCreatedBy?: string },
  ): Promise<ListProductsResult> {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      throw ApiError.badRequest('minPrice cannot be greater than maxPrice');
    }

    const offset = (query.page - 1) * query.limit;
    const search = query.search ?? query.q;
    const brands = mergeArrayFilter(query.brand, query.brands);
    const productTypes = mergeArrayFilter(query.productType, query.productTypes);
    const availabilities = mergeArrayFilter(
      query.availability,
      query.availabilities,
    ) as GetAllProductsQuery['availability'];
    const minRating = query.minRating ?? query.rating;

    const { products, total } = await productRepository.findAll({
      limit: query.limit,
      offset,
      search,
      category: query.category,
      brands,
      productTypes,
      availabilities,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      minRating,
      featured: query.featured,
      flashDeal: query.flashDeal,
      isActive: options?.forceActiveOnly ? true : query.isActive,
      createdBy: options?.forceCreatedBy ?? query.createdBy,
      sortBy: query.sortBy,
    });

    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

    return {
      products,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  },

  async getManagedProducts(
    query: GetAllProductsQuery,
    requester: AuthenticatedUser,
  ): Promise<ManageProductsResult> {
    const scopeCreatorId = requester.role === 'admin' ? query.createdBy : requester.id;

    const [listResult, stats] = await Promise.all([
      this.getAllProducts(query, {
        forceActiveOnly: false,
        forceCreatedBy: scopeCreatorId,
      }),
      productRepository.getManagementStats(requester.role === 'admin' ? undefined : requester.id),
    ]);

    return {
      ...listResult,
      stats,
    };
  },

  async getProductById(id: string): Promise<{ product: Product; relatedProducts: Product[] }> {
    const product = await productRepository.findById(id);
    if (!product) {
      throw ApiError.notFound('Product not found');
    }

    const relatedProducts = await productRepository.findRelated(
      product.id,
      product.categoryId,
      product.brand,
      4,
    );

    return { product, relatedProducts };
  },

  async getProductBySlug(slug: string): Promise<{ product: Product; relatedProducts: Product[] }> {
    const product = await productRepository.findBySlug(slug);
    if (!product) {
      throw ApiError.notFound('Product not found');
    }

    const relatedProducts = await productRepository.findRelated(
      product.id,
      product.categoryId,
      product.brand,
      4,
    );

    return { product, relatedProducts };
  },

  async updateProduct(
    id: string,
    input: UpdateProductInput,
    requester: AuthenticatedUser,
  ): Promise<Product> {
    const existing = await productRepository.findById(id);
    if (!existing) {
      throw ApiError.notFound('Product not found');
    }

    const isAdmin = requester.role === 'admin';
    if (!isAdmin && existing.createdBy !== requester.id) {
      throw ApiError.forbidden('You can only update products that you created');
    }

    if (input.categoryId !== undefined && input.categoryId !== existing.categoryId) {
      const category = await categoryRepository.findById(input.categoryId);
      if (!category) {
        throw ApiError.badRequest('Selected category does not exist');
      }
    }

    const nextPrice = input.price ?? existing.price;
    const nextOldPrice = input.oldPrice !== undefined ? input.oldPrice : existing.oldPrice;
    if (nextOldPrice !== null && nextOldPrice < nextPrice) {
      throw ApiError.badRequest('Old price must be greater than or equal to current price');
    }

    let normalizedColors = input.colors;
    let normalizedColor = input.color;
    if (normalizedColor !== undefined && normalizedColors === undefined) {
      normalizedColors = Array.from(new Set([normalizedColor, ...existing.colors]));
    } else if (normalizedColors !== undefined && normalizedColors.length > 0) {
      const targetColor = normalizedColor ?? existing.color;
      normalizedColor = normalizedColors.includes(targetColor) ? targetColor : normalizedColors[0];
    }

    const updateData: UpdateProductData = {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.price !== undefined ? { price: input.price } : {}),
      ...(input.oldPrice !== undefined ? { oldPrice: input.oldPrice } : {}),
      ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
      ...(input.productType !== undefined ? { productType: input.productType } : {}),
      ...(input.brand !== undefined ? { brand: input.brand } : {}),
      ...(input.availability !== undefined ? { availability: input.availability } : {}),
      ...(normalizedColor !== undefined ? { color: normalizedColor } : {}),
      ...(normalizedColors !== undefined ? { colors: normalizedColors } : {}),
      ...(input.stock !== undefined ? { stock: input.stock } : {}),
      ...(input.sku !== undefined ? { sku: input.sku.toUpperCase() } : {}),
      ...(input.specs !== undefined ? { specs: input.specs } : {}),
      ...(input.image !== undefined ? { image: input.image } : {}),
      ...(input.images !== undefined ? { images: input.images } : {}),
      ...(input.imageAlt !== undefined ? { imageAlt: input.imageAlt } : {}),
      ...(input.blendWhite !== undefined ? { blendWhite: input.blendWhite } : {}),
      ...(isAdmin && input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
      ...(isAdmin && input.isFlashDeal !== undefined ? { isFlashDeal: input.isFlashDeal } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    };

    const updated = await productRepository.update(id, updateData);
    if (!updated) {
      throw ApiError.notFound('Product not found');
    }

    return updated;
  },

  async deleteProduct(id: string, requester: AuthenticatedUser): Promise<void> {
    const existing = await productRepository.findById(id);
    if (!existing) {
      throw ApiError.notFound('Product not found');
    }

    if (requester.role !== 'admin' && existing.createdBy !== requester.id) {
      throw ApiError.forbidden('You can only delete products that you created');
    }

    const deleted = await productRepository.softDelete(id);
    if (!deleted) {
      throw ApiError.notFound('Product not found');
    }
  },

  async getProductReviews(productId: string, query: GetReviewsQuery): Promise<ListReviewsResult> {
    const existing = await productRepository.findById(productId);
    if (!existing) {
      throw ApiError.notFound('Product not found');
    }

    const offset = (query.page - 1) * query.limit;
    const { reviews, total } = await productRepository.findReviewsByProductId(
      productId,
      query.limit,
      offset,
    );

    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

    return {
      reviews,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  },

  async addOrUpdateReview(
    productId: string,
    input: CreateReviewInput,
    requester: AuthenticatedUser,
  ): Promise<{ review: ProductReview; rating: number; reviewCount: number }> {
    const existing = await productRepository.findById(productId);
    if (!existing) {
      throw ApiError.notFound('Product not found');
    }

    return productRepository.upsertReview(productId, requester.id, input.rating, input.comment);
  },
};
