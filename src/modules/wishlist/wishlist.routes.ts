import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { wishlistController } from './wishlist.controller';
import { wishlistProductSchema } from './wishlist.schema';

const wishlistRouter = Router();

wishlistRouter.use(requireAuth);

wishlistRouter.get('/', wishlistController.getWishlist);
wishlistRouter.post(
  '/toggle/:productId',
  validate(wishlistProductSchema),
  wishlistController.toggle,
);
wishlistRouter.delete('/:productId', validate(wishlistProductSchema), wishlistController.remove);

export { wishlistRouter };
