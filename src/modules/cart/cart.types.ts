import type { ProductAvailability, ProductSpec } from '../product/product.types';

export interface CartProductSummary {
  id: string;
  slug: string;
  title: string;
  author: string;
  authorVerified: boolean;
  price: number;
  oldPrice: number | null;
  rating: number;
  reviewCount: number;
  description: string;
  category: string;
  productType: string;
  brand: string;
  availability: ProductAvailability;
  color: string;
  colors: string[];
  stock: number;
  sku: string;
  specs: ProductSpec[];
  image: string;
  imageAlt: string;
  blendWhite: boolean;
  isActive: boolean;
}

export interface CartItem {
  id: string;
  productId: string;
  selectedColor: string;
  quantity: number;
  lineTotal: number;
  product: CartProductSummary;
  createdAt: Date;
  updatedAt: Date;
}

export interface CartSummary {
  totalItems: number;
  subtotal: number;
}

export interface CartResponseData {
  items: CartItem[];
  summary: CartSummary;
}
