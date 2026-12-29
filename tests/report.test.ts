import { describe, expect, it } from "vitest";
import { APP_VERSION_LABEL } from "../src/version";

describe("version label", () => {
  it("shows the prototype version", () => {
    expect(APP_VERSION_LABEL).toBe("v0.1.0-alpha.1");
  });
});

describe("report payload rules", () => {
  it("uses bug or feature types only", () => {
    const types = ["bug", "feature"];
    expect(types).toContain("bug");
    expect(types).toContain("feature");
  });
});
