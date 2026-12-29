const URL_RE = /https?:\/\/[^\s]+/gi;
const IP_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
const TOKEN_RE =
  /(api[_-]?key|access[_-]?token|x-emby-token|authorization|token)\s*[:=]\s*\S+/gi;
const USER_RE = /(user(name)?|password|passwd|pwd)\s*[:=]\s*\S+/gi;
const HOST_RE = /\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?\b/gi;

export function sanitizeErrorText(raw: unknown): string {
  let text = "";
  if (typeof raw === "string") text = raw;
  else if (raw instanceof Error) text = raw.message;
  else if (raw == null) text = "";
  else text = String(raw);

  text = text.replace(URL_RE, "[redacted-url]");
  text = text.replace(IP_RE, "[redacted-ip]");
  text = text.replace(TOKEN_RE, "$1=[redacted]");
  text = text.replace(USER_RE, "$1=[redacted]");
  text = text.replace(HOST_RE, "[redacted-host]");
  if (text.length > 1800) text = text.slice(0, 1800);
  return text.trim();
}

export function containsSensitiveValue(text: string): boolean {
  return (
    /https?:\/\//i.test(text) ||
    /\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(text) ||
    /(password|passwd|pwd|access[_-]?token|api[_-]?key)\s*[:=]/i.test(text)
  );
}
