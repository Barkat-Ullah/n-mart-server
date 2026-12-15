export type ContactMessageStatus = 'new' | 'read' | 'replied' | 'archived';

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  status: ContactMessageStatus;
  adminNote: string | null;
  userId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateContactMessageData {
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  userId: string | null;
}

export interface UpdateContactMessageData {
  status?: ContactMessageStatus;
  adminNote?: string | null;
}

export interface ContactStats {
  total: number;
  newCount: number;
  readCount: number;
  repliedCount: number;
  archivedCount: number;
}

export interface ContactPaginationMeta extends Record<string, unknown> {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListContactsResult {
  contacts: ContactMessage[];
  stats: ContactStats;
  meta: ContactPaginationMeta;
}
