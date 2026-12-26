/**
 * Type-only compatibility for shared server DTOs.
 * No Cloudflare runtime or database code is imported.
 */
type SqlStorageValue =
  ArrayBuffer | string | number | null;