import { createId } from "./util";

const KEYS = {
  serverUrl: "betterfin.serverUrl",
  accessToken: "betterfin.accessToken",
  userId: "betterfin.userId",
  userName: "betterfin.userName",
  deviceId: "betterfin.deviceId",
  autoErrorReports: "betterfin.autoErrorReports",
} as const;

export interface Session {
  serverUrl: string;
  accessToken: string;
  userId: string;
  userName: string;
}

function read(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function write(key: string, value: string): void {
  localStorage.setItem(key, value);
}

function remove(key: string): void {
  localStorage.removeItem(key);
}

export function getDeviceId(): string {
  const existing = read(KEYS.deviceId);
  if (existing) return existing;
  const created = createId();
  write(KEYS.deviceId, created);
  return created;
}

export function getSavedServerUrl(): string {
  return read(KEYS.serverUrl);
}

export function saveServerUrl(serverUrl: string): void {
  write(KEYS.serverUrl, serverUrl);
}

export function getSession(): Session | null {
  const serverUrl = read(KEYS.serverUrl);
  const accessToken = read(KEYS.accessToken);
  const userId = read(KEYS.userId);
  const userName = read(KEYS.userName);
  if (!serverUrl || !accessToken || !userId) return null;
  return { serverUrl, accessToken, userId, userName };
}

export function saveSession(session: Session): void {
  write(KEYS.serverUrl, session.serverUrl);
  write(KEYS.accessToken, session.accessToken);
  write(KEYS.userId, session.userId);
  write(KEYS.userName, session.userName);
}

export function clearSession(): void {
  remove(KEYS.accessToken);
  remove(KEYS.userId);
  remove(KEYS.userName);
}

export function autoErrorReportsEnabled(): boolean {
  const value = read(KEYS.autoErrorReports);
  if (value === "") return true;
  return value !== "false";
}

export function setAutoErrorReportsEnabled(enabled: boolean): void {
  write(KEYS.autoErrorReports, enabled ? "true" : "false");
}
