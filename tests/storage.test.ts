import { beforeEach, describe, expect, it } from "vitest";
import {
  autoErrorReportsEnabled,
  clearSession,
  getSession,
  saveSession,
  setAutoErrorReportsEnabled,
} from "../src/storage";

const memory = new Map<string, string>();

beforeEach(() => {
  memory.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => {
        memory.set(key, value);
      },
      removeItem: (key: string) => {
        memory.delete(key);
      },
    },
  });
});

describe("session storage", () => {
  it("stores the access token on the device and can clear it", () => {
    saveSession({
      serverUrl: "http://media.local:8096",
      accessToken: "tok",
      userId: "u1",
      userName: "viewer",
    });
    expect(getSession()?.accessToken).toBe("tok");
    clearSession();
    expect(getSession()).toBeNull();
  });

  it("defaults automatic error reports to on", () => {
    expect(autoErrorReportsEnabled()).toBe(true);
    setAutoErrorReportsEnabled(false);
    expect(autoErrorReportsEnabled()).toBe(false);
  });
});
