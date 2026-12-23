
import { sign, verify } from "hono/jwt";

export type UserRole = "fan" | "admin";

export interface AuthUser {
  id: string;
  role: UserRole;
}

const TOKEN_EXPIRY = 24 * 60 * 60;

export async function createToken(
  user: AuthUser,
  secret: string
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  return sign(
    {
      sub: user.id,
      role: user.role,
      iat: now,
      exp: now + TOKEN_EXPIRY
    },
    secret,
    "HS256"
  );
}

export async function verifyToken(
  token: string,
  secret: string
): Promise<AuthUser | null> {
  try {
    const payload = await verify(
      token,
      secret,
      "HS256"
    );

    if (
      typeof payload.sub !== "string" ||
      payload.sub.length === 0 ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000) ||
      (payload.role !== "fan" &&
        payload.role !== "admin")
    ) {
      return null;
    }

    return {
      id: payload.sub,
      role: payload.role
    };
  } catch {
    return null;
  }
}
