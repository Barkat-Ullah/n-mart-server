import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { cartController } from './cart.controller';
import { addCartItemSchema, removeCartItemSchema, updateCartItemSchema } from './cart.schema';

const cartRouter = Router();

cartRouter.use(requireAuth);

cartRouter.get('/', cartController.getCart);
cartRouter.post('/items', validate(addCartItemSchema), cartController.addItem);
cartRouter.patch('/items/:id', validate(updateCartItemSchema), cartController.updateItem);
cartRouter.delete('/items/:id', validate(removeCartItemSchema), cartController.removeItem);
cartRouter.delete('/', cartController.clearCart);

export { cartRouter };
