import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import {
  listOrdersQuerySchema,
  orderIdParamsSchema,
  type CreateOrderInput,
  type UpdateOrderStatusInput,
  type ValidateCouponInput,
} from './order.schema';
import { orderService } from './order.service';

export const orderController = {
  validateCoupon: asyncHandler((req, res) => {
    const input = req.body as ValidateCouponInput;
    const result = orderService.validateCoupon(input);
    sendSuccess(res, 200, 'Coupon applied successfully', result);
  }),

  create: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const input = req.body as CreateOrderInput;
    const order = await orderService.createOrder(req.user.id, input);
    sendSuccess(res, 201, 'Order placed successfully', { order });
  }),

  list: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const query = listOrdersQuerySchema.parse(req.query);
    const { orders, stats, meta } = await orderService.listOrders(query, req.user);
    sendSuccess(res, 200, 'Orders retrieved successfully', { orders, stats }, meta);
  }),

  getById: asyncHandler(async (req, res) => {
    if (!req.user) throw ApiError.unauthorized('Authentication required');
    const { id } = orderIdParamsSchema.parse(req.params);
    const order = await orderService.getOrderById(id, req.user);
    sendSuccess(res, 200, 'Order retrieved successfully', { order });
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const { id } = orderIdParamsSchema.parse(req.params);
    const input = req.body as UpdateOrderStatusInput;
    const order = await orderService.updateOrderStatus(id, input);
    sendSuccess(res, 200, 'Order status updated successfully', { order });
  }),
};
