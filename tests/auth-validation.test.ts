import { describe, it, expect } from "vitest";

import {
  signupSchema,
  loginSchema
} from "../src/server/validation/auth.schema";

describe("Authentication validation", () => {
  const validUser = {
    name: "Test Fan",
    email: "fan@example.com",
    password: "ExamplePassword123"
  };

  it("should accept valid signup data", () => {
    expect(
      signupSchema.safeParse(validUser).success
    ).toBe(true);
  });

  it("should reject invalid email", () => {
    expect(
      signupSchema.safeParse({
        ...validUser,
        email: "invalid-email"
      }).success
    ).toBe(false);
  });

  it("should reject short passwords", () => {
    expect(
      signupSchema.safeParse({
        ...validUser,
        password: "123"
      }).success
    ).toBe(false);
  });

  it("should normalize email and name", () => {
    const result = signupSchema.parse({
      ...validUser,
      name: "  Test Fan  ",
      email: "  FAN@EXAMPLE.COM  "
    });

    expect(result.name).toBe("Test Fan");
    expect(result.email).toBe("fan@example.com");
  });

  it("should reject admin role injection", () => {
    expect(
      signupSchema.safeParse({
        ...validUser,
        role: "admin"
      }).success
    ).toBe(false);
  });

  it("should accept valid login data", () => {
    expect(
      loginSchema.safeParse({
        email: validUser.email,
        password: validUser.password
      }).success
    ).toBe(true);
  });

  it("should reject missing login password", () => {
    expect(
      loginSchema.safeParse({
        email: validUser.email
      }).success
    ).toBe(false);
  });

  it("should reject excessively long passwords", () => {
    expect(
      signupSchema.safeParse({
        ...validUser,
        password: "a".repeat(129)
      }).success
    ).toBe(false);
  });
});