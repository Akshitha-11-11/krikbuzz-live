
const ITERATIONS = 100_000;
const SALT_LENGTH = 16;
const HASH_LENGTH = 256;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) =>
      byte.toString(16).padStart(2, "0")
    )
    .join("");
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  if (
    hex.length % 2 !== 0 ||
    !/^[0-9a-f]+$/i.test(hex)
  ) {
    throw new Error("Invalid hexadecimal value");
  }

  const bytes = new Uint8Array(hex.length / 2);

  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(
      hex.slice(i * 2, i * 2 + 2),
      16
    );
  }

  return bytes;
}

async function deriveHash(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number
): Promise<string> {
  const encoder = new TextEncoder();

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations,
      hash: "SHA-256"
    },
    key,
    HASH_LENGTH
  );

  return toHex(new Uint8Array(bits));
}

export async function hashPassword(
  password: string
) {
  const salt = crypto.getRandomValues(
    new Uint8Array(SALT_LENGTH)
  );

  const hash = await deriveHash(
    password,
    salt,
    ITERATIONS
  );

  return {
    hash,
    salt: toHex(salt),
    iterations: ITERATIONS
  };
}

export async function verifyPassword(
  password: string,
  storedHash: string,
  storedSalt: string,
  iterations: number
): Promise<boolean> {
  const calculatedHash = await deriveHash(
    password,
    fromHex(storedSalt),
    iterations
  );

  if (calculatedHash.length !== storedHash.length) {
    return false;
  }

  let difference = 0;

  for (let i = 0; i < calculatedHash.length; i++) {
    difference |=
      calculatedHash.charCodeAt(i) ^
      storedHash.charCodeAt(i);
  }

  return difference === 0;
}
