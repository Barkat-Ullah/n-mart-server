import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import {
  cartItemIdParamsSchema,
  type AddCartItemInput,
  type UpdateCartItemInput,
} from './cart.schema';
import { cartService } from './cart.service';

export const cartController = {
  getCart: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const data = await cartService.getCart(req.user.id);
    sendSuccess(res, 200, 'Cart retrieved successfully', data);
  }),

  addItem: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const input = req.body as AddCartItemInput;
    const data = await cartService.addItem(req.user.id, input);
    sendSuccess(res, 201, 'Item added to cart', data);
  }),

  updateItem: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const { id } = cartItemIdParamsSchema.parse(req.params);
    const input = req.body as UpdateCartItemInput;
    const data = await cartService.updateItem(req.user.id, id, input);
    sendSuccess(res, 200, 'Cart item updated', data);
  }),

  removeItem: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const { id } = cartItemIdParamsSchema.parse(req.params);
    const data = await cartService.removeItem(req.user.id, id);
    sendSuccess(res, 200, 'Item removed from cart', data);
  }),

  clearCart: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const data = await cartService.clearCart(req.user.id);
    sendSuccess(res, 200, 'Cart cleared successfully', data);
  }),
};
