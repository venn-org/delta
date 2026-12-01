import { AppState, type AppStateStatus } from "react-native";

const mockStartAutoRefresh = jest.fn();
const mockStopAutoRefresh = jest.fn();

jest.mock("@supabase/supabase-js", () => ({
  createClient: jest.fn(() => ({
    auth: {
      startAutoRefresh: mockStartAutoRefresh,
      stopAutoRefresh: mockStopAutoRefresh,
    },
  })),
}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

import { createMobileClient, registerAuthRefresh } from "../supabase";

describe("registerAuthRefresh", () => {
  let listener: ((state: AppStateStatus) => void) | undefined;
  const remove = jest.fn();

  beforeEach(() => {
    mockStartAutoRefresh.mockClear();
    mockStopAutoRefresh.mockClear();
    remove.mockClear();
    listener = undefined;
    jest.spyOn(AppState, "addEventListener").mockImplementation((type, handler) => {
      if (type === "change") listener = handler as (state: AppStateStatus) => void;
      return { remove };
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("starts and stops auto refresh with AppState", () => {
    const unregister = registerAuthRefresh();
    expect(listener).toBeDefined();
    mockStartAutoRefresh.mockClear();

    listener!("active");
    expect(mockStartAutoRefresh).toHaveBeenCalledTimes(1);
    expect(mockStopAutoRefresh).not.toHaveBeenCalled();

    listener!("background");
    expect(mockStopAutoRefresh).toHaveBeenCalledTimes(1);

    unregister();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("returns the same client every time", () => {
    expect(createMobileClient()).toBe(createMobileClient());
  });
});
