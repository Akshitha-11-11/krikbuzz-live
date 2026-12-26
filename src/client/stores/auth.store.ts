import { create } from "zustand";

import {
  persist,
  createJSONStorage
} from "zustand/middleware";

import type {
  AuthUser,
  LoginInput,
  SignupInput
} from "@/types/auth";

import {
  login as loginRequest,
  signup as signupRequest
} from "@/services/auth/auth.api";

import {
  isSessionValid
} from "@/services/auth/session";

import {
  getErrorMessage
} from "@/services/api";

interface AuthStore {
  user: AuthUser | null;
  token: string | null;

  loading: boolean;
  error: string | null;

  login: (
    input: LoginInput
  ) => Promise<boolean>;

  signup: (
    input: SignupInput
  ) => Promise<boolean>;

  logout: () => void;

  clearError: () => void;

  validateSession: () => boolean;
}

export const useAuthStore =
  create<AuthStore>()(
    persist(
      (set, get) => ({
        user: null,
        token: null,
        loading: false,
        error: null,

        login: async (input) => {
          if (get().loading) {
            return false;
          }

          set({
            loading: true,
            error: null
          });

          try {
            const response =
              await loginRequest(input);

            if (
              !isSessionValid(response.token)
            ) {
              throw new Error(
                "Invalid session token"
              );
            }

            set({
              user: response.user,
              token: response.token,
              loading: false,
              error: null
            });

            return true;
          } catch (error) {
            set({
              loading: false,
              error: getErrorMessage(error)
            });

            return false;
          }
        },

        signup: async (input) => {
          if (get().loading) {
            return false;
          }

          set({
            loading: true,
            error: null
          });

          try {
            const response =
              await signupRequest(input);

            if (
              !isSessionValid(response.token)
            ) {
              throw new Error(
                "Invalid session token"
              );
            }

            set({
              user: response.user,
              token: response.token,
              loading: false,
              error: null
            });

            return true;
          } catch (error) {
            set({
              loading: false,
              error: getErrorMessage(error)
            });

            return false;
          }
        },

        logout: () =>
          set({
            user: null,
            token: null,
            loading: false,
            error: null
          }),

        clearError: () =>
          set({ error: null }),

        validateSession: () => {
          const { token, user } = get();

          if (
            !token ||
            !user ||
            !isSessionValid(token)
          ) {
            get().logout();
            return false;
          }

          return true;
        }
      }),

      {
        name: "krikbuzz-auth",

        storage: createJSONStorage(
          () => sessionStorage
        ),

        partialize: (state) => ({
          user: state.user,
          token: state.token
        })
      }
    )
  );