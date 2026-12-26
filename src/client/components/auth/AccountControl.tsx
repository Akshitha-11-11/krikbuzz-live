
import { useEffect, useRef } from "react";

import {
  UserRound,
  LogOut,
  X
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { AuthPanel } from "./AuthPanel";
import { useAuthStore } from "@/stores/auth.store";

export function AccountControl() {
  const dialog = useRef<HTMLDialogElement>(null);

  const user = useAuthStore(
    (state) => state.user
  );

  const logout = useAuthStore(
    (state) => state.logout
  );

  const validateSession = useAuthStore(
    (state) => state.validateSession
  );

  useEffect(() => {
    validateSession();

    const timer = window.setInterval(
      validateSession,
      30000
    );

    return () => window.clearInterval(timer);
  }, [validateSession]);

  return (
    <>
      {user ? (
        <div className="flex items-center gap-2">
          <div className="hidden sm:block">
            <p className="max-w-28 truncate text-sm font-semibold">
              {user.name}
            </p>

            <p className="text-xs capitalize text-muted">
              {user.role}
            </p>
          </div>

          <Button
            variant="ghost"
            aria-label="Sign out"
            className="px-2"
            onClick={logout}
          >
            <LogOut className="size-5" />
          </Button>
        </div>
      ) : (
        <Button
          variant="secondary"
          aria-label="Sign in or create account"
          onClick={() =>
            dialog.current?.showModal()
          }
        >
          <UserRound className="size-4" />

          <span className="hidden sm:inline">
            Sign in
          </span>
        </Button>
      )}

      <dialog
        ref={dialog}
        aria-label="Krikbuzz account"
        className="fixed inset-0 m-auto
          max-h-[90dvh] w-[calc(100%-2rem)]
          max-w-md overflow-y-auto rounded-xl
          border border-border bg-surface
          p-4 text-foreground
          backdrop:bg-black/70"
      >
        <div className="mb-2 flex justify-end">
          <Button
            variant="ghost"
            aria-label="Close account dialog"
            onClick={() =>
              dialog.current?.close()
            }
          >
            <X className="size-5" />
          </Button>
        </div>

        <AuthPanel
          onSuccess={() =>
            dialog.current?.close()
          }
        />
      </dialog>
    </>
  );
}
