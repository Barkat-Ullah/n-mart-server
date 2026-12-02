import type { AuthenticatedUser } from '../../types/express';
import { ApiError } from '../../utils/ApiError';
import { userRepository } from './user.repository';
import type { ListUsersQuery, ListUsersResult, PublicUser } from './user.types';

export const userService = {
  async getAllUsers({ page, limit }: ListUsersQuery): Promise<ListUsersResult> {
    const offset = (page - 1) * limit;
    const { users, total } = await userRepository.findAll(limit, offset);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      users,
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  },

  async getUserById(id: string, requester: AuthenticatedUser): Promise<PublicUser> {
    if (requester.role !== 'admin' && requester.id !== id) {
      throw ApiError.forbidden('You do not have permission to view this user');
    }

    const user = await userRepository.findById(id);
    if (!user) {
      throw ApiError.notFound('User not found');
    }

    return user;
  },
};

