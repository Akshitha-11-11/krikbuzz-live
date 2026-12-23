import type { AuthUser } from "../utils/jwt";

export type AppEnv = {
  Bindings: Env;

  Variables: {
    user: AuthUser;
  };
};