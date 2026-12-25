
import type {
  UserRole,
} from "../utils/jwt";

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
}

export async function getUserProfile(
  env: Env,
  userId: string
): Promise<UserProfile | null> {
  const stub = env.USERS.get(
    env.USERS.idFromName("users")
  );

  const response = await stub.fetch(
    "https://users.internal/profile",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ userId }),
    }
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(
      "User profile lookup failed"
    );
  }

  return response.json<UserProfile>();
}
