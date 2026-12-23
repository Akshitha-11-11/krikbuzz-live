export async function compareSecrets(
  provided: string,
  expected: string
): Promise<boolean> {

  const encoder = new TextEncoder();

  const providedHash = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      encoder.encode(provided)
    )
  );

  const expectedHash = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      encoder.encode(expected)
    )
  );

  let difference = 0;

  for (let i = 0; i < expectedHash.length; i++) {
    difference |=
      providedHash[i] ^ expectedHash[i];
  }

  return difference === 0;
}