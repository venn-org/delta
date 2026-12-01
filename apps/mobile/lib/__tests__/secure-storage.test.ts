const mockStore = new Map<string, string>();

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => mockStore.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    // The real limit this adapter exists for: SecureStore rejects or
    // truncates values over 2048 bytes.
    if (new TextEncoder().encode(value).length > 2048) {
      throw new Error(`value for ${key} is over 2048 bytes`);
    }
    mockStore.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockStore.delete(key);
  }),
}));

import { secureStorage } from "../secure-storage";

describe("secureStorage", () => {
  beforeEach(() => mockStore.clear());

  it("round-trips a value over 2KB and removes every chunk", async () => {
    // Multi-byte characters too, so chunking has to count bytes, not chars.
    const value = JSON.stringify({ token: "x".repeat(5000), name: "Ünïcødé 名前 😀".repeat(200) });

    await secureStorage.setItem("sb-test-auth-token", value);
    expect(mockStore.size).toBeGreaterThan(2);
    expect(await secureStorage.getItem("sb-test-auth-token")).toBe(value);

    await secureStorage.removeItem("sb-test-auth-token");
    expect(mockStore.size).toBe(0);
    expect(await secureStorage.getItem("sb-test-auth-token")).toBeNull();
  });

  it("drops stale chunks when a long value is replaced by a short one", async () => {
    await secureStorage.setItem("k", "y".repeat(9000));
    await secureStorage.setItem("k", "short");
    expect(await secureStorage.getItem("k")).toBe("short");
    expect([...mockStore.keys()]).toEqual(["k"]);
  });
});
