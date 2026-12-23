
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { compareSecrets } from "../utils/secrets";
import { authRateLimit } from "../middleware/rate-limit";
import {
  signupSchema,
  loginSchema
} from "../validation/auth.schema";

import { createToken } from "../utils/jwt";

import type { PublicUser } from "../types/user";

const auth = new Hono<{ Bindings: Env }>();

auth.use(
  "*",
  bodyLimit({
    maxSize: 4096,
    onError: (c) => {
      return c.json(
        { error: "Request body too large" },
        413
      );
    }
  })
);

auth.post("/signup", authRateLimit("signup"), async (c) => {
      let body: unknown;

  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { error: "Invalid JSON body" },
      400
    );
  }

  const result = signupSchema.safeParse(body);

  if (!result.success) {
    return c.json(
      { error: "Invalid signup data" },
      400
    );
  }


  if (!c.env.JWT_SECRET ||
      c.env.JWT_SECRET.length < 32) {
    return c.json(
      { error: "Authentication unavailable" },
      503
    );
  }

  const objectId =
    c.env.USERS.idFromName("users");

  const userObject =
    c.env.USERS.get(objectId);

  const response = await userObject.fetch(
    "https://users.internal/signup",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(result.data)
    }
  );

  if (!response.ok) {
    return response;
  }

  const { user } = await response.json<{
    user: PublicUser;
  }>();

  const token = await createToken(
    user,
    c.env.JWT_SECRET
  );

  c.header("Cache-Control", "no-store");

  return c.json(
    { token, user },
    201
  );
});

auth.post(
  "/login",
  authRateLimit("login"),
  async (c) => {
  let body: unknown;

  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { error: "Invalid JSON body" },
      400
    );
  }

  const result = loginSchema.safeParse(body);

  if (!result.success) {
    return c.json(
      { error: "Invalid login data" },
      400
    );
  }

  if (!c.env.JWT_SECRET ||
      c.env.JWT_SECRET.length < 32) {
    return c.json(
      { error: "Authentication unavailable" },
      503
    );
  }

  const objectId =
    c.env.USERS.idFromName("users");

  const userObject =
    c.env.USERS.get(objectId);

  const response = await userObject.fetch(
    "https://users.internal/login",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(result.data)
    }
  );

  if (!response.ok) {
    return response;
  }

  const { user } = await response.json<{
    user: PublicUser;
  }>();

  const token = await createToken(
    user,
    c.env.JWT_SECRET
  );

  c.header("Cache-Control", "no-store");

  return c.json({
    token,
    user
  });
});

auth.post("/provision-admin", authRateLimit("provision-admin"), async (c) => {

  c.header("Cache-Control", "no-store");

  const expectedSecret =
    c.env.ADMIN_SETUP_SECRET;

  if (!expectedSecret ||
      expectedSecret.length < 32) {

    return c.json(
      { error: "Admin provisioning disabled" },
      503
    );
  }

  const providedSecret =
    c.req.header("X-Admin-Setup-Secret");

  if (!providedSecret ||
      providedSecret.length !== expectedSecret.length) {

    return c.json(
      { error: "Unauthorized provisioning request" },
      401
    );
  }

  const authorized = await compareSecrets(
    providedSecret,
    expectedSecret
  );

  if (!authorized) {
    return c.json(
      { error: "Unauthorized provisioning request" },
      401
    );
  }

  let body: unknown;

  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { error: "Invalid JSON body" },
      400
    );
  }

  const result = signupSchema.safeParse(body);

  if (!result.success) {
    return c.json(
      { error: "Invalid admin account data" },
      400
    );
  }

  const objectId =
    c.env.USERS.idFromName("users");

  const userObject =
    c.env.USERS.get(objectId);

  const response = await userObject.fetch(
    "https://users.internal/provision-admin",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(result.data)
    }
  );

  return response;
});


export default auth;
