import { APP_PLATFORM, APP_VERSION } from "../version";
import { autoErrorReportsEnabled } from "../storage";
import { sanitizeErrorText } from "../sanitize";

/** Same Betterfin API used by the Roku and Fire TV clients. */
export const BETTERFIN_API_BASE_URL = "https://betterfin-api.garner6583.workers.dev";

export type FeedbackType = "bug" | "feature";

export interface FeedbackPayload {
  type: FeedbackType;
  platform: string;
  message: string;
  appVersion?: string;
  osVersion?: string;
  deviceModel?: string;
  errorCode?: string;
}

function apiUrl(path: string): string {
  const base = BETTERFIN_API_BASE_URL.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function postFeedback(payload: FeedbackPayload): Promise<boolean> {
  try {
    const response = await fetch(apiUrl("/v1/feedback"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function submitAutoErrorReport(message: unknown): Promise<void> {
  if (!autoErrorReportsEnabled()) return;
  const sanitized = sanitizeErrorText(message);
  if (!sanitized) return;
  await postFeedback({
    type: "bug",
    platform: APP_PLATFORM,
    appVersion: APP_VERSION,
    message: sanitized,
  });
}

export function osVersionLabel(): string {
  const ua = navigator.userAgent || "";
  const webos = ua.match(/Web0S[/\s]?([0-9.]+)/i) || ua.match(/WebOS[/\s]?([0-9.]+)/i);
  if (webos?.[1]) return webos[1];
  const chrome = ua.match(/Chrome\/([0-9.]+)/);
  if (chrome?.[1]) return `Chrome ${chrome[1]}`;
  return "unknown";
}

export function deviceModelLabel(): string {
  const ua = navigator.userAgent || "";
  if (/Web0S|WebOS|webOS/i.test(ua)) return "LG webOS TV";
  return "Browser";
}
