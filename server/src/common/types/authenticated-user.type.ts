import type { Request } from 'express';

export type AuthenticatedUser = {
  id: string;
  email: string;
  role?: string;
  uid?: string;
};

export type FirebaseUser = {
  uid: string;
  id?: string;
  email?: string;
  name?: string;
  picture?: string;
};

export interface AuthenticatedRequest extends Request {
  user: FirebaseUser;
}
