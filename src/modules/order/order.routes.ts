import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { orderController } from './order.controller';
import {
  createOrderSchema,
  getOrderByIdSchema,
  listOrdersSchema,
  updateOrderStatusSchema,
  validateCouponSchema,
} from './order.schema';

const orderRouter = Router();

orderRouter.post(
  '/validate-coupon',
  validate(validateCouponSchema),
  orderController.validateCoupon,
);
orderRouter.post('/', requireAuth, validate(createOrderSchema), orderController.create);
orderRouter.get('/', requireAuth, validate(listOrdersSchema), orderController.list);
orderRouter.get('/:id', requireAuth, validate(getOrderByIdSchema), orderController.getById);
orderRouter.patch(
  '/:id/status',
  requireAuth,
  requireRole('admin'),
  validate(updateOrderStatusSchema),
  orderController.updateStatus,
);

export { orderRouter };
