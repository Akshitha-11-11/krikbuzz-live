export function getTokenExpiration(
  token: string
): number | null {
  try {
    const parts = token.split(".");

    if (parts.length !== 3) {
      return null;
    }

    const encoded = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const padded = encoded.padEnd(
      Math.ceil(encoded.length / 4) * 4,
      "="
    );

    const payload = JSON.parse(
      atob(padded)
    );

    if (
      typeof payload.exp !== "number" ||
      !Number.isFinite(payload.exp)
    ) {
      return null;
    }

    return payload.exp * 1000;
  } catch {
    return null;
  }
}

export function isSessionValid(
  token: string
): boolean {
  const expiration =
    getTokenExpiration(token);

  return (
    expiration !== null &&
    expiration > Date.now()
  );
}