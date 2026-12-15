import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { withTransaction } from '../../config/db';
import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import { signAccessToken } from '../../utils/jwt';
import { userRepository } from '../user/user.repository';
import { toPublicUser, type PublicUser } from '../user/user.types';
import { authRepository } from './auth.repository';
import type {
  AuthResponseData,
  ForgotPasswordInput,
  ForgotPasswordResponseData,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from './auth.types';

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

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
      phone: input.phone ?? null,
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

  async forgotPassword(input: ForgotPasswordInput): Promise<ForgotPasswordResponseData | null> {
    const user = await userRepository.findByEmail(input.email);
    if (!user || !user.isActive) {
      return null;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_EXPIRES_MINUTES * 60 * 1000);

    await withTransaction(async (client) => {
      await authRepository.invalidateUserResetTokens(user.id, client);
      await authRepository.createPasswordResetToken(user.id, tokenHash, expiresAt, client);
    });

    if (env.NODE_ENV === 'production') {
      return null;
    }

    return {
      resetToken: rawToken,
      expiresAt,
    };
  },

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const tokenHash = hashResetToken(input.token);

    await withTransaction(async (client) => {
      const tokenRecord = await authRepository.findPasswordResetTokenByHashForUpdate(
        tokenHash,
        client,
      );

      if (!tokenRecord || tokenRecord.usedAt !== null || tokenRecord.expiresAt <= new Date()) {
        throw ApiError.badRequest('Invalid or expired password reset token');
      }

      const user = await userRepository.findById(tokenRecord.userId);
      if (!user) {
        throw ApiError.badRequest('Invalid or expired password reset token');
      }

      if (!user.isActive) {
        throw ApiError.forbidden('Account is deactivated');
      }

      const passwordHash = await bcrypt.hash(input.newPassword, env.BCRYPT_SALT_ROUNDS);
      const updated = await userRepository.updatePasswordHash(user.id, passwordHash, client);
      if (!updated) {
        throw ApiError.notFound('User not found');
      }

      await authRepository.invalidateUserResetTokens(user.id, client);
    });
  },
};
