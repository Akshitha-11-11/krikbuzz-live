
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly retryAfter?: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ApiOptions extends RequestInit {
  token?: string;
  timeoutMs?: number;
}

export async function apiRequest<T>(
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const {
    token,
    timeoutMs = 15000,
    signal,
    ...requestOptions
  } = options;

  const controller = new AbortController();

  const abort = () => controller.abort();

  if (signal?.aborted) {
    controller.abort();
  }

  signal?.addEventListener("abort", abort, {
    once: true
  });

  const timeout = window.setTimeout(
    () => controller.abort(),
    timeoutMs
  );

  const headers = new Headers(
    requestOptions.headers
  );

  headers.set("Accept", "application/json");

  if (requestOptions.body) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  if (token) {
    headers.set(
      "Authorization",
      `Bearer ${token}`
    );
  }

  try {
    const response = await fetch(path, {
      ...requestOptions,
      headers,
      signal: controller.signal,
      cache: "no-store"
    });

    if (!response.ok) {
      const body = await response
        .json()
        .catch(() => null);

      const retryAfter =
        response.headers.get("Retry-After");

      throw new ApiError(
        typeof body?.error === "string"
          ? body.error
          : `Request failed (${response.status})`,

        response.status,

        typeof body?.code === "string"
          ? body.code
          : undefined,

        retryAfter
          ? Number(retryAfter)
          : undefined
      );
    }

    return await response.json() as T;
  } finally {
    window.clearTimeout(timeout);

    signal?.removeEventListener(
      "abort",
      abort
    );
  }
}

export function getErrorMessage(
  error: unknown
): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  if (
    error instanceof Error &&
    error.name === "AbortError"
  ) {
    return "The request was cancelled or timed out.";
  }

  if (error instanceof TypeError) {
    return "Unable to reach the server. Check your connection.";
  }

  return "An unexpected error occurred.";
}
