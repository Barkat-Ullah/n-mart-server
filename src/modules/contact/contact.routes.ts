import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middlewares/auth.middleware';
import { requireRole } from '../../middlewares/role.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { contactController } from './contact.controller';
import {
  createContactSchema,
  deleteContactSchema,
  getContactByIdSchema,
  listContactsSchema,
  updateContactSchema,
} from './contact.schema';

const contactRouter = Router();

contactRouter.post('/', optionalAuth, validate(createContactSchema), contactController.create);
contactRouter.get(
  '/',
  requireAuth,
  requireRole('admin'),
  validate(listContactsSchema),
  contactController.list,
);
contactRouter.get(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate(getContactByIdSchema),
  contactController.getById,
);
contactRouter.patch(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate(updateContactSchema),
  contactController.update,
);
contactRouter.delete(
  '/:id',
  requireAuth,
  requireRole('admin'),
  validate(deleteContactSchema),
  contactController.remove,
);

export { contactRouter };
