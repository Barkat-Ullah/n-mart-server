import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { wishlistProductParamsSchema } from './wishlist.schema';
import { wishlistService } from './wishlist.service';

export const wishlistController = {
  getWishlist: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const data = await wishlistService.getWishlist(req.user.id);
    sendSuccess(res, 200, 'Wishlist retrieved successfully', data);
  }),

  toggle: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const { productId } = wishlistProductParamsSchema.parse(req.params);
    const data = await wishlistService.toggle(req.user.id, productId);
    sendSuccess(res, 200, data.wishlisted ? 'Added to wishlist' : 'Removed from wishlist', data);
  }),

  remove: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const { productId } = wishlistProductParamsSchema.parse(req.params);
    const data = await wishlistService.remove(req.user.id, productId);
    sendSuccess(res, 200, 'Removed from wishlist', data);
  }),
};
