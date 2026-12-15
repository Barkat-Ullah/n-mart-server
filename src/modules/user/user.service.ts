import type { AuthenticatedUser } from '../../types/express';
import { ApiError } from '../../utils/ApiError';
import { userRepository } from './user.repository';
import type { UpdateProfileInput } from './user.schema';
import type {
  ListUsersQuery,
  ListUsersResult,
  PublicUser,
  UpdateUserProfileData,
} from './user.types';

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

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<PublicUser> {
    const updateData: UpdateUserProfileData = {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.avatar !== undefined ? { avatar: input.avatar } : {}),
    };

    const updated = await userRepository.updateProfile(userId, updateData);
    if (!updated) {
      throw ApiError.notFound('User not found');
    }

    return updated;
  },
};
