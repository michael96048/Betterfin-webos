import { describe, expect, it } from "vitest";
import { normalizeServerUrl, pickPlaybackSource } from "../src/api/jellyfin";

describe("normalizeServerUrl", () => {
  it("adds http when the user types a host only", () => {
    expect(normalizeServerUrl("media.local:8096")).toBe("http://media.local:8096");
  });

  it("strips a trailing slash", () => {
    expect(normalizeServerUrl("https://media.local/jellyfin/")).toBe("https://media.local/jellyfin");
  });

  it("rejects an empty address", () => {
    expect(() => normalizeServerUrl("  ")).toThrow(/server address/i);
  });
});

describe("pickPlaybackSource", () => {
  it("direct plays when the server allows it", () => {
    const picked = pickPlaybackSource({
      MediaSources: [
        {
          Id: "src1",
          Container: "mp4",
          SupportsDirectPlay: true,
        },
      ],
    });
    expect(picked.playMethod).toBe("DirectPlay");
    expect(picked.urlPath).toContain("/Videos/src1/stream.mp4");
  });

  it("uses TranscodingUrl when direct play is not supported", () => {
    const picked = pickPlaybackSource({
      MediaSources: [
        {
          Id: "src2",
          SupportsDirectPlay: false,
          TranscodingUrl: "/videos/src2/master.m3u8?foo=1",
        },
      ],
    });
    expect(picked.playMethod).toBe("Transcode");
    expect(picked.urlPath).toContain("master.m3u8");
  });
});
