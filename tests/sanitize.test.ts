import { describe, expect, it } from "vitest";
import { containsSensitiveValue, sanitizeErrorText } from "../src/sanitize";

describe("sanitizeErrorText", () => {
  it("redacts urls, ips, tokens, and passwords", () => {
    const raw =
      "Failed http://media.example:8096/Items password=secret token=abc123 from 192.168.1.20";
    const clean = sanitizeErrorText(raw);
    expect(clean).not.toMatch(/http/i);
    expect(clean).not.toContain("192.168.1.20");
    expect(clean).not.toContain("secret");
    expect(clean).not.toContain("abc123");
    expect(clean).toContain("[redacted-url]");
    expect(clean).toContain("[redacted-ip]");
  });

  it("never keeps a password assignment", () => {
    expect(containsSensitiveValue("password=hunter2")).toBe(true);
    expect(sanitizeErrorText("password=hunter2")).toContain("[redacted]");
  });
});
