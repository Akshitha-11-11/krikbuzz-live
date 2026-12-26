import { apiRequest } from "@/services/api";

import type {
  AuthResponse,
  LoginInput,
  SignupInput
} from "@/types/auth";

export function login(
  input: LoginInput
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify(input)
    }
  );
}

export function signup(
  input: SignupInput
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>(
    "/api/auth/signup",
    {
      method: "POST",
      body: JSON.stringify(input)
    }
  );
}