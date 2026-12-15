import { ApiError } from '../../utils/ApiError';
import { productRepository } from '../product/product.repository';
import { wishlistRepository } from './wishlist.repository';
import type { ToggleWishlistResponseData, WishlistResponseData } from './wishlist.types';

export const wishlistService = {
  async getWishlist(userId: string): Promise<WishlistResponseData> {
    const items = await wishlistRepository.findByUserId(userId);
    return {
      items,
      productIds: items.map((item) => item.productId),
    };
  },

  async toggle(userId: string, productId: string): Promise<ToggleWishlistResponseData> {
    const exists = await wishlistRepository.exists(userId, productId);
    let wishlisted: boolean;

    if (exists) {
      await wishlistRepository.remove(userId, productId);
      wishlisted = false;
    } else {
      const product = await productRepository.findById(productId);
      if (!product) {
        throw ApiError.notFound('Product not found');
      }
      await wishlistRepository.add(userId, productId);
      wishlisted = true;
    }

    const productIds = await wishlistRepository.findProductIdsByUserId(userId);
    return { productId, wishlisted, productIds };
  },

  async remove(
    userId: string,
    productId: string,
  ): Promise<{ productId: string; productIds: string[] }> {
    await wishlistRepository.remove(userId, productId);
    const productIds = await wishlistRepository.findProductIdsByUserId(userId);
    return { productId, productIds };
  },
};
