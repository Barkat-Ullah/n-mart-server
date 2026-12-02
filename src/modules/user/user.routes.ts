import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { userController } from './user.controller';
import { getAllUsersSchema, getUserByIdSchema } from './user.schema';

const userRouter = Router();

userRouter.get(
  '/',
  requireAuth,
  requireRole('admin'),
  validate(getAllUsersSchema),
  userController.getAll,
);
userRouter.get('/:id', requireAuth, validate(getUserByIdSchema), userController.getById);

export { userRouter };

