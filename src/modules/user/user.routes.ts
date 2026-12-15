import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { optionalCloudImageUpload } from '../../middlewares/upload.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { userController } from './user.controller';
import { getAllUsersSchema, getUserByIdSchema, updateProfileSchema } from './user.schema';

const userRouter = Router();

userRouter.get(
  '/',
  requireAuth,
  requireRole('admin'),
  validate(getAllUsersSchema),
  userController.getAll,
);
userRouter.patch(
  '/me',
  requireAuth,
  optionalCloudImageUpload('avatar', 'avatars'),
  validate(updateProfileSchema),
  userController.updateMe,
);
userRouter.get('/:id', requireAuth, validate(getUserByIdSchema), userController.getById);

export { userRouter };
