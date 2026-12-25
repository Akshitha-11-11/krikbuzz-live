
import { rateLimitSchema } from "../validation/rate-limit.schema";
import { DurableObject } from "cloudflare:workers";
import { sha256 } from "../utils/hash";


import { USERS_SCHEMA } from "../db/users.schema";
import { RATE_LIMIT_SCHEMA } from "../db/rate-limit.schema";
import { AuthRateLimitStore } from "../db/rate-limit.store";

import {
  hashPassword,
  verifyPassword
} from "../utils/password";

import {
  signupSchema,
  loginSchema
} from "../validation/auth.schema";

import type {
  SignupInput,
  LoginInput
} from "../validation/auth.schema";

import { toPublicUser } from "../types/user";
import type { UserRecord } from "../types/user";
import type { UserRole } from "../utils/jwt";

export class UserObject extends DurableObject<Env> {

  private sql: SqlStorage;
  private rateLimiter: AuthRateLimitStore;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);

    this.sql = ctx.storage.sql;

    this.sql.exec(USERS_SCHEMA);
    this.sql.exec(RATE_LIMIT_SCHEMA);

    this.rateLimiter = new AuthRateLimitStore(
      this.sql
    );
  }

  private findByEmail(
    email: string
  ): UserRecord | null {

    const rows = this.sql.exec<UserRecord>(
      `SELECT * FROM users
       WHERE email = ?
       LIMIT 1`,
      email
    ).toArray();

    return rows[0] ?? null;
  }

  private adminExists(): boolean {

    const rows = this.sql.exec(
      `SELECT id FROM users
       WHERE role = 'admin'
       LIMIT 1`
    ).toArray();

    return rows.length > 0;
  }

  private async createUser(
    input: SignupInput,
    role: UserRole
  ): Promise<Response> {

    if (this.findByEmail(input.email)) {
      return Response.json(
        { error: "Email already registered" },
        { status: 409 }
      );
    }

    if (role === "admin" && this.adminExists()) {
      return Response.json(
        { error: "Admin already provisioned" },
        { status: 409 }
      );
    }

    const passwordData =
      await hashPassword(input.password);

    const user: UserRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      email: input.email,
      password_hash: passwordData.hash,
      password_salt: passwordData.salt,
      password_iterations: passwordData.iterations,
      role,
      created_at: Date.now()
    };

    // Recheck after asynchronous password hashing.

    if (this.findByEmail(user.email)) {
      return Response.json(
        { error: "Email already registered" },
        { status: 409 }
      );
    }

    if (role === "admin" && this.adminExists()) {
      return Response.json(
        { error: "Admin already provisioned" },
        { status: 409 }
      );
    }

    this.sql.exec(
      `INSERT INTO users (
        id,
        name,
        email,
        password_hash,
        password_salt,
        password_iterations,
        role,
        created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      user.id,
      user.name,
      user.email,
      user.password_hash,
      user.password_salt,
      user.password_iterations,
      user.role,
      user.created_at
    );

    return Response.json(
      { user: toPublicUser(user) },
      { status: 201 }
    );
  }

  private async login(
    input: LoginInput
  ): Promise<Response> {

    const accountKey = await sha256(
      input.email.trim().toLowerCase()
    );

    const accountLimit = this.rateLimiter.consume(
      "login-account",
      accountKey
    );

    if (!accountLimit.allowed) {
      return Response.json(
        {
          error: "Too many requests",
          retryAfter: accountLimit.retryAfter
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              accountLimit.retryAfter
            ),
            "Cache-Control": "no-store"
          }
        }
      );
    }

    const user = this.findByEmail(input.email);

    if (!user) {
      await verifyPassword(
        input.password,
        "0".repeat(64),
        "0".repeat(32),
        100_000
      );

      return Response.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    const validPassword = await verifyPassword(
      input.password,
      user.password_hash,
      user.password_salt,
      user.password_iterations
    );

    if (!validPassword) {
      return Response.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    return Response.json({
      user: toPublicUser(user)
    });
  }


  async fetch(
    request: Request
  ): Promise<Response> {

    const url = new URL(request.url);

    if (request.method !== "POST") {
       return Response.json(
        { error: "Method not allowed" },
        { status: 405 }
      );
    }

    const allowedPaths = [
  "/signup",
  "/login",
  "/provision-admin",
  "/rate-limit",
  "/profile"
];

    if (!allowedPaths.includes(url.pathname)) {
      return Response.json(
        { error: "Route not found" },
        { status: 404 }
      );
    }

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }
    if (url.pathname === "/profile") {
  if (
    typeof body !== "object" ||
    body === null ||
    !("userId" in body) ||
    typeof body.userId !== "string" ||
    body.userId.length === 0 ||
    body.userId.length > 128
  ) {
    return Response.json(
      { error: "Invalid user ID" },
      { status: 400 }
    );
  }

  const user = this.ctx.storage.sql.exec<{
    id: string;
    name: string;
    role: string;
  }>(
    `
    SELECT id, name, role
    FROM users
    WHERE id = ?
    `,
    body.userId
  ).toArray()[0];

  if (!user) {
    return Response.json(
      { error: "User not found" },
      { status: 404 }
    );
  }

  return Response.json(user, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
    if (url.pathname === "/rate-limit") {

  const result = rateLimitSchema.safeParse(body);

  if (!result.success) {
    return Response.json(
      { error: "Invalid rate limit request" },
      { status: 400 }
    );
  }

  const rateLimitResult = this.rateLimiter.consume(
    result.data.operation,
    result.data.clientKey
  );

  return Response.json(rateLimitResult);
}

    if (
      url.pathname === "/signup" ||
      url.pathname === "/provision-admin"
    ) {

      const result = signupSchema.safeParse(body);

      if (!result.success) {
        return Response.json(
          { error: "Invalid signup data" },
          { status: 400 }
        );
      }

      const role: UserRole =
        url.pathname === "/provision-admin"
          ? "admin"
          : "fan";

      return this.createUser(result.data, role);
    }

    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return Response.json(
        { error: "Invalid login data" },
        { status: 400 }
      );
    }

    return this.login(result.data);
  }
}
