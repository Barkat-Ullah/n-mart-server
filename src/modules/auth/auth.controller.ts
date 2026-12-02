import { ApiError } from '../../utils/ApiError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { authService } from './auth.service';
import type { LoginInput, RegisterInput } from './auth.types';

export const authController = {
  register: asyncHandler(async (req, res) => {
    const input = req.body as RegisterInput;
    const result = await authService.register(input);
    sendSuccess(res, 201, 'User registered successfully', result);
  }),

  login: asyncHandler(async (req, res) => {
    const input = req.body as LoginInput;
    const result = await authService.login(input);
    sendSuccess(res, 200, 'Logged in successfully', result);
  }),

  logout: asyncHandler((_req, res) => {
    sendSuccess(res, 200, 'Logged out successfully', null);
  }),

  me: asyncHandler(async (req, res) => {
    if (!req.user) {
      throw ApiError.unauthorized('Authentication required');
    }

    const user = await authService.getCurrentUser(req.user.id);
    sendSuccess(res, 200, 'Current user retrieved successfully', { user });
  }),
};
