
import { useState } from "react";
import type { FormEvent } from "react";

import { Eye, EyeOff, UserRound } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuthStore } from "@/stores/auth.store";

const inputClass =
  "w-full rounded-lg border border-border " +
  "bg-canvas px-3 py-3 text-sm text-foreground";

export function AuthPanel({
  onSuccess
}: {
  onSuccess?: () => void;
}) {
  const [mode, setMode] =
    useState<"login" | "signup">("login");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] =
    useState(false);

  const {
    login,
    signup,
    loading,
    error,
    clearError
  } = useAuthStore();

  async function submit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const success = mode === "login"
      ? await login({
          email: email.trim().toLowerCase(),
          password
        })
      : await signup({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password
        });

    if (success) {
      setPassword("");
      onSuccess?.();
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md">
      <UserRound
        className="mb-3 size-8 text-accent"
        aria-hidden="true"
      />

      <h2 className="text-xl font-bold">
        {mode === "login"
          ? "Welcome back"
          : "Join the arena"}
      </h2>

      <p className="mt-1 text-sm text-muted">
        Predict, compete and experience cricket live.
      </p>

      <div className="my-5 grid grid-cols-2 gap-2">
        {(["login", "signup"] as const).map(
          (item) => (
            <Button
              key={item}
              variant={
                mode === item
                  ? "primary"
                  : "secondary"
              }
              disabled={loading}
              aria-pressed={mode === item}
              onClick={() => {
                setMode(item);
                clearError();
              }}
            >
              {item === "login"
                ? "Sign in"
                : "Create account"}
            </Button>
          )
        )}
      </div>

      <form
        className="space-y-4"
        onSubmit={submit}
      >
        {mode === "signup" && (
          <label className="block space-y-1">
            <span className="text-sm font-medium">
              Full name
            </span>

            <input
              className={inputClass}
              value={name}
              onChange={(e) =>
                setName(e.target.value)
              }
              autoComplete="name"
              minLength={2}
              maxLength={80}
              required
            />
          </label>
        )}

        <label className="block space-y-1">
          <span className="text-sm font-medium">
            Email address
          </span>

          <input
            className={inputClass}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) =>
              setEmail(e.target.value)
            }
            maxLength={254}
            required
          />
        </label>

        <label className="block space-y-1">
          <span className="text-sm font-medium">
            Password
          </span>

          <span className="relative block">
            <input
              className={`${inputClass} pr-12`}
              type={
                showPassword ? "text" : "password"
              }
              autoComplete={
                mode === "signup"
                  ? "new-password"
                  : "current-password"
              }
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              minLength={
                mode === "signup" ? 8 : 1
              }
              maxLength={128}
              required
            />

            <button
              type="button"
              className="absolute right-3 top-3 text-muted"
              aria-label={
                showPassword
                  ? "Hide password"
                  : "Show password"
              }
              onClick={() =>
                setShowPassword(!showPassword)
              }
            >
              {showPassword
                ? <EyeOff size={20} />
                : <Eye size={20} />}
            </button>
          </span>
        </label>

        {mode === "signup" && (
          <p className="text-xs text-muted">
            Use at least 8 characters.
            New accounts are registered as fans.
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <Button
          type="submit"
          loading={loading}
          className="w-full"
        >
          {mode === "login"
            ? "Sign in"
            : "Create fan account"}
        </Button>
      </form>
    </Card>
  );
}
