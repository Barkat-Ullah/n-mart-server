import bcrypt from 'bcrypt';
import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import { signAccessToken } from '../../utils/jwt';
import { userRepository } from '../user/user.repository';
import { toPublicUser, type PublicUser } from '../user/user.types';
import type { AuthResponseData, LoginInput, RegisterInput } from './auth.types';

export const authService = {
  async register(input: RegisterInput): Promise<AuthResponseData> {
    const existingUser = await userRepository.findByEmail(input.email);
    if (existingUser) {
      throw ApiError.conflict('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);

    const user = await userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'user',
    });

    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return { user, accessToken };
  },

  async login(input: LoginInput): Promise<AuthResponseData> {
    const user = await userRepository.findByEmail(input.email);
    if (!user) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    if (!user.isActive) {
      throw ApiError.forbidden('Account is deactivated');
    }

    const publicUser = toPublicUser(user);
    const accessToken = signAccessToken({
      sub: publicUser.id,
      email: publicUser.email,
      role: publicUser.role,
    });

    return { user: publicUser, accessToken };
  },

  async getCurrentUser(userId: string): Promise<PublicUser> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw ApiError.unauthorized('User account no longer exists');
    }

    if (!user.isActive) {
      throw ApiError.forbidden('Account is deactivated');
    }

    return user;
  },
};
