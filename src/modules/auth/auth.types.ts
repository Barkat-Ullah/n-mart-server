import type { z } from 'zod';
import type { PublicUser } from '../user/user.types';
import type { loginBodySchema, registerBodySchema } from './auth.schema';

export type RegisterInput = z.infer<typeof registerBodySchema>;
export type LoginInput = z.infer<typeof loginBodySchema>;

export interface AuthResponseData {
  user: PublicUser;
  accessToken: string;
}
