import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { getAllUsersQuerySchema, getUserByIdParamsSchema } from './user.schema';
import { userService } from './user.service';

export const userController = {
  getAll: asyncHandler(async (req, res) => {
    const query = getAllUsersQuerySchema.parse(req.query);
    const { users, meta } = await userService.getAllUsers(query);
    sendSuccess(res, 200, 'Users retrieved successfully', { users }, meta);
  }),

  getById: asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const { id } = getUserByIdParamsSchema.parse(req.params);
    const user = await userService.getUserById(id, req.user);
    sendSuccess(res, 200, 'User retrieved successfully', { user });
  }),
};

