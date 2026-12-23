import type { UserRole } from "../utils/jwt";

export interface UserRecord
  extends Record<string, SqlStorageValue> {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  password_salt: string;
  password_iterations: number;
  role: UserRole;
  created_at: number;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export function toPublicUser(
  user: UserRecord
): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };
}