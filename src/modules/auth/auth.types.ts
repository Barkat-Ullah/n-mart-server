import type { z } from 'zod';
import type { PublicUser } from '../user/user.types';
import type {
  forgotPasswordBodySchema,
  loginBodySchema,
  registerBodySchema,
  resetPasswordBodySchema,
} from './auth.schema';

export type RegisterInput = z.infer<typeof registerBodySchema>;
export type LoginInput = z.infer<typeof loginBodySchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordBodySchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordBodySchema>;

export interface AuthResponseData {
  user: PublicUser;
  accessToken: string;
}

export interface ForgotPasswordResponseData {
  resetToken: string;
  expiresAt: Date;
}
