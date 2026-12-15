import { ApiError } from '../../utils/ApiError';
import { productRepository } from '../product/product.repository';
import { cartRepository } from './cart.repository';
import type { AddCartItemInput, UpdateCartItemInput } from './cart.schema';
import type { CartItem, CartResponseData } from './cart.types';

function buildCartResponse(items: CartItem[]): CartResponseData {
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
  return {
    items,
    summary: {
      totalItems,
      subtotal,
    },
  };
}

export const cartService = {
  async getCart(userId: string): Promise<CartResponseData> {
    const items = await cartRepository.findByUserId(userId);
    return buildCartResponse(items);
  },

  async addItem(userId: string, input: AddCartItemInput): Promise<CartResponseData> {
    const product = await productRepository.findById(input.productId);
    if (!product || !product.isActive) {
      throw ApiError.notFound('Product not found or unavailable');
    }

    if (product.stock <= 0) {
      throw ApiError.badRequest('This product is currently out of stock');
    }

    const selectedColor = input.selectedColor || product.color || 'Default';
    const existing = await cartRepository.findByUserProductColor(userId, product.id, selectedColor);

    if (existing) {
      const nextQuantity = Math.min(product.stock, existing.quantity + input.quantity);
      await cartRepository.updateQuantity(existing.id, userId, nextQuantity);
    } else {
      const safeQuantity = Math.min(product.stock, input.quantity);
      await cartRepository.insertItem(userId, product.id, selectedColor, safeQuantity);
    }

    return this.getCart(userId);
  },

  async updateItem(
    userId: string,
    cartItemId: string,
    input: UpdateCartItemInput,
  ): Promise<CartResponseData> {
    const existing = await cartRepository.findItemById(cartItemId, userId);
    if (!existing) {
      throw ApiError.notFound('Cart item not found');
    }

    if (existing.product.stock <= 0) {
      throw ApiError.badRequest('This product is currently out of stock');
    }

    if (input.quantity > existing.product.stock) {
      throw ApiError.badRequest(`Only ${existing.product.stock} unit(s) available in stock`);
    }

    await cartRepository.updateQuantity(cartItemId, userId, input.quantity);
    return this.getCart(userId);
  },

  async removeItem(userId: string, cartItemId: string): Promise<CartResponseData> {
    const deleted = await cartRepository.deleteItem(cartItemId, userId);
    if (!deleted) {
      throw ApiError.notFound('Cart item not found');
    }

    return this.getCart(userId);
  },

  async clearCart(userId: string): Promise<CartResponseData> {
    await cartRepository.clearByUserId(userId);
    return {
      items: [],
      summary: { totalItems: 0, subtotal: 0 },
    };
  },
};
