import { Socket } from 'socket.io';

export interface AuthenticatedUser {
  id: string;
  email?: string;
  token?: string;
}

export interface AuthenticatedSocketData {
  user: AuthenticatedUser;
}

export type AuthenticatedSocket = Socket<
  Record<string, never>,
  Record<string, never>,
  Record<string, never>,
  AuthenticatedSocketData
>;
