
import { describe, it, expect } from "vitest";

import {
  AUTH_RATE_LIMITS,
  getWindowStart,
  getRetryAfter
} from "../src/server/services/rate-limit";

describe("Authentication rate limit configuration", () => {

  it("allows 10 login requests per minute per IP", () => {
    expect(AUTH_RATE_LIMITS.login).toEqual({
      maxRequests: 10,
      windowMs: 60_000
    });
  });

  it("allows 20 login requests per minute per account", () => {
    expect(AUTH_RATE_LIMITS["login-account"]).toEqual({
      maxRequests: 20,
      windowMs: 60_000
    });
  });

  it("allows 5 signup requests per minute", () => {
    expect(AUTH_RATE_LIMITS.signup).toEqual({
      maxRequests: 5,
      windowMs: 60_000
    });
  });

  it("allows 3 admin provisioning requests per minute", () => {
    expect(AUTH_RATE_LIMITS["provision-admin"]).toEqual({
      maxRequests: 3,
      windowMs: 60_000
    });
  });

});

describe("Fixed window calculation", () => {

  it("calculates the beginning of a window", () => {
    expect(getWindowStart(75_000, 60_000))
      .toBe(60_000);
  });

  it("keeps requests in the same window", () => {
    expect(getWindowStart(61_000, 60_000))
      .toBe(getWindowStart(119_999, 60_000));
  });

  it("starts a new window at the boundary", () => {
    expect(getWindowStart(120_000, 60_000))
      .toBe(120_000);
  });

  it("supports a ten-second window", () => {
    expect(getWindowStart(25_000, 10_000))
      .toBe(20_000);
  });

});

describe("Retry-After calculation", () => {

  it("returns remaining seconds", () => {
    expect(getRetryAfter(
      75_000, 60_000, 60_000
    )).toBe(45);
  });

  it("rounds partial seconds upward", () => {
    expect(getRetryAfter(
      119_500, 60_000, 60_000
    )).toBe(1);
  });

  it("returns zero when the window expires", () => {
    expect(getRetryAfter(
      120_000, 60_000, 60_000
    )).toBe(0);
  });

  it("never returns a negative value", () => {
    expect(getRetryAfter(
      130_000, 60_000, 60_000
    )).toBe(0);
  });

});
