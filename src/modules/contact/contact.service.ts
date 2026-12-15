import { ApiError } from '../../utils/ApiError';
import { contactRepository } from './contact.repository';
import type { CreateContactInput, ListContactsQuery, UpdateContactInput } from './contact.schema';
import type { ContactMessage, ListContactsResult } from './contact.types';

export const contactService = {
  async createMessage(input: CreateContactInput, userId: string | null): Promise<ContactMessage> {
    return contactRepository.create({
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      subject: input.subject ?? null,
      message: input.message,
      userId,
    });
  },

  async listMessages(query: ListContactsQuery): Promise<ListContactsResult> {
    const offset = (query.page - 1) * query.limit;
    const [{ contacts, total }, stats] = await Promise.all([
      contactRepository.findAll({
        status: query.status,
        search: query.search,
        limit: query.limit,
        offset,
      }),
      contactRepository.getStats(),
    ]);

    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);

    return {
      contacts,
      stats,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  },

  async getMessageById(id: string): Promise<ContactMessage> {
    const message = await contactRepository.findById(id);
    if (!message) {
      throw ApiError.notFound('Contact message not found');
    }
    return message;
  },

  async updateMessage(id: string, input: UpdateContactInput): Promise<ContactMessage> {
    const updated = await contactRepository.update(id, {
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.adminNote !== undefined ? { adminNote: input.adminNote } : {}),
    });

    if (!updated) {
      throw ApiError.notFound('Contact message not found');
    }
    return updated;
  },

  async deleteMessage(id: string): Promise<void> {
    const deleted = await contactRepository.remove(id);
    if (!deleted) {
      throw ApiError.notFound('Contact message not found');
    }
  },
};
