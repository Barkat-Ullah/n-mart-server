import type { UserRole } from '../../types/express';

export type ProductAvailability = 'In Stock' | 'Pre-Order' | 'Upcoming';

export type ProductSortOption =
  'featured' | 'price-asc' | 'price-desc' | 'rating-desc' | 'title-asc' | 'newest';

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductCreator {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isVerified: boolean;
  avatar: string | null;
}

export interface ProductCategorySummary {
  id: string;
  title: string;
  slug: string;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  oldPrice: number | null;
  categoryId: string;
  category: ProductCategorySummary;
  productType: string;
  brand: string;
  availability: ProductAvailability;
  color: string;
  colors: string[];
  stock: number;
  sku: string;
  specs: ProductSpec[];
  image: string;
  images: string[];
  imageAlt: string;
  blendWhite: boolean;
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  isFlashDeal: boolean;
  isActive: boolean;
  isDeleted: boolean;
  createdBy: string;
  creator: ProductCreator;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateProductData {
  title: string;
  slug: string;
  description: string;
  price: number;
  oldPrice: number | null;
  categoryId: string;
  productType: string;
  brand: string;
  availability: ProductAvailability;
  color: string;
  colors: string[];
  stock: number;
  sku: string;
  specs: ProductSpec[];
  image: string;
  images: string[];
  imageAlt: string;
  blendWhite: boolean;
  isFeatured: boolean;
  isFlashDeal: boolean;
  isActive: boolean;
  createdBy: string;
}

export interface UpdateProductData {
  title?: string;
  slug?: string;
  description?: string;
  price?: number;
  oldPrice?: number | null;
  categoryId?: string;
  productType?: string;
  brand?: string;
  availability?: ProductAvailability;
  color?: string;
  colors?: string[];
  stock?: number;
  sku?: string;
  specs?: ProductSpec[];
  image?: string;
  images?: string[];
  imageAlt?: string;
  blendWhite?: boolean;
  isFeatured?: boolean;
  isFlashDeal?: boolean;
  isActive?: boolean;
}

export interface ListProductsRepoFilters {
  limit: number;
  offset: number;
  search?: string;
  category?: string;
  brands?: string[];
  productTypes?: string[];
  availabilities?: ProductAvailability[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  featured?: boolean;
  flashDeal?: boolean;
  isActive?: boolean;
  createdBy?: string;
  sortBy: ProductSortOption;
}

export interface ProductPaginationMeta extends Record<string, unknown> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListProductsResult {
  products: Product[];
  meta: ProductPaginationMeta;
}

export interface ProductManagementStats {
  totalProducts: number;
  activeProducts: number;
  inStockProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
}

export interface ManageProductsResult extends ListProductsResult {
  stats: ProductManagementStats;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  rating: number;
  comment: string;
  user: {
    id: string;
    name: string;
    avatar: string | null;
    isVerified: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface ListReviewsResult {
  reviews: ProductReview[];
  meta: ProductPaginationMeta;
}
