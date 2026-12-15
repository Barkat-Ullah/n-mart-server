import type { CartProductSummary } from '../cart/cart.types';

export interface WishlistItem {
  id: string;
  productId: string;
  product: CartProductSummary;
  createdAt: Date;
}

export interface WishlistResponseData {
  items: WishlistItem[];
  productIds: string[];
}

export interface ToggleWishlistResponseData {
  productId: string;
  wishlisted: boolean;
  productIds: string[];
}
