import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { shippingController } from './shipping.controller';
import { createShippingAddressSchema, deleteShippingAddressSchema } from './shipping.schema';

const shippingRouter = Router();

shippingRouter.get('/methods', shippingController.getMethods);
shippingRouter.get('/addresses', requireAuth, shippingController.getAddresses);
shippingRouter.post(
  '/addresses',
  requireAuth,
  validate(createShippingAddressSchema),
  shippingController.createAddress,
);
shippingRouter.delete(
  '/addresses/:id',
  requireAuth,
  validate(deleteShippingAddressSchema),
  shippingController.deleteAddress,
);

export { shippingRouter };
