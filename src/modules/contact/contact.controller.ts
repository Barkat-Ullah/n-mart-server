import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import {
  contactIdParamsSchema,
  listContactsQuerySchema,
  type CreateContactInput,
  type UpdateContactInput,
} from './contact.schema';
import { contactService } from './contact.service';

export const contactController = {
  create: asyncHandler(async (req, res) => {
    const input = req.body as CreateContactInput;
    const contact = await contactService.createMessage(input, req.user?.id ?? null);
    sendSuccess(res, 201, 'Thank you! Your message has been sent successfully', { contact });
  }),

  list: asyncHandler(async (req, res) => {
    const query = listContactsQuerySchema.parse(req.query);
    const { contacts, stats, meta } = await contactService.listMessages(query);
    sendSuccess(res, 200, 'Contact messages retrieved successfully', { contacts, stats }, meta);
  }),

  getById: asyncHandler(async (req, res) => {
    const { id } = contactIdParamsSchema.parse(req.params);
    const contact = await contactService.getMessageById(id);
    sendSuccess(res, 200, 'Contact message retrieved successfully', { contact });
  }),

  update: asyncHandler(async (req, res) => {
    const { id } = contactIdParamsSchema.parse(req.params);
    const input = req.body as UpdateContactInput;
    const contact = await contactService.updateMessage(id, input);
    sendSuccess(res, 200, 'Contact message updated successfully', { contact });
  }),

  remove: asyncHandler(async (req, res) => {
    const { id } = contactIdParamsSchema.parse(req.params);
    await contactService.deleteMessage(id);
    sendSuccess(res, 200, 'Contact message deleted successfully', { id });
  }),
};
