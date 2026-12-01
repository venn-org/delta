import * as SecureStore from "expo-secure-store";

/**
 * Supabase auth storage backed by expo-secure-store (Android Keystore).
 *
 * SecureStore caps a value at 2048 bytes, and a Supabase session (two JWTs
 * plus the user object) runs well past that. Long values are split into
 * chunks stored under `<key>.<i>`, with `<key>` holding a marker that records
 * how many chunks there are. Chunks are cut by UTF-8 byte length, not string
 * length, because user metadata can contain multi-byte characters.
 */

const MAX_BYTES = 2000; // headroom under SecureStore's 2048
const MARKER = "__venn_chunks__:";

function utf8Length(codePoint: number): number {
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  if (codePoint < 0x10000) return 3;
  return 4;
}

function split(value: string): string[] {
  const chunks: string[] = [];
  let current = "";
  let bytes = 0;
  // for..of walks code points, so a surrogate pair is never cut in half.
  for (const char of value) {
    const size = utf8Length(char.codePointAt(0)!);
    if (bytes + size > MAX_BYTES) {
      chunks.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  chunks.push(current);
  return chunks;
}

const chunkKey = (key: string, index: number) => `${key}.${index}`;

function chunkCount(head: string | null): number {
  if (head === null || !head.startsWith(MARKER)) return 0;
  const count = Number(head.slice(MARKER.length));
  return Number.isInteger(count) && count > 0 ? count : 0;
}

async function removeItem(key: string): Promise<void> {
  const count = chunkCount(await SecureStore.getItemAsync(key));
  for (let i = 0; i < count; i++) {
    await SecureStore.deleteItemAsync(chunkKey(key, i));
  }
  await SecureStore.deleteItemAsync(key);
}

async function getItem(key: string): Promise<string | null> {
  const head = await SecureStore.getItemAsync(key);
  const count = chunkCount(head);
  if (count === 0) return head;

  const parts: string[] = [];
  for (let i = 0; i < count; i++) {
    const part = await SecureStore.getItemAsync(chunkKey(key, i));
    // A missing chunk means a half-written value; treat it as no session
    // rather than hand Supabase a corrupt one.
    if (part === null) return null;
    parts.push(part);
  }
  return parts.join("");
}

async function setItem(key: string, value: string): Promise<void> {
  // Clear the previous value first: it may have had more chunks than this one.
  await removeItem(key);
  const chunks = split(value);
  if (chunks.length === 1) {
    await SecureStore.setItemAsync(key, value);
    return;
  }
  for (let i = 0; i < chunks.length; i++) {
    await SecureStore.setItemAsync(chunkKey(key, i), chunks[i]);
  }
  // The marker goes last, so a crash mid-write leaves no marker pointing at
  // missing chunks.
  await SecureStore.setItemAsync(key, `${MARKER}${chunks.length}`);
}

export const secureStorage = { getItem, setItem, removeItem };
