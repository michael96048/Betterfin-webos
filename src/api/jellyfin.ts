import { APP_NAME, APP_VERSION } from "../version";
import { getDeviceId } from "../storage";

export interface PublicSystemInfo {
  ServerName?: string;
  Version?: string;
  Id?: string;
}

export interface PublicUser {
  Id: string;
  Name: string;
  PrimaryImageTag?: string;
  HasPassword?: boolean;
}

export interface UserItemData {
  PlaybackPositionTicks?: number;
  PlayedPercentage?: number;
  Played?: boolean;
  IsFavorite?: boolean;
}

export interface BaseItem {
  Id: string;
  Name: string;
  Type?: string;
  Overview?: string;
  ProductionYear?: number;
  OfficialRating?: string;
  CommunityRating?: number;
  RunTimeTicks?: number;
  SeriesName?: string;
  SeriesId?: string;
  IndexNumber?: number;
  ParentIndexNumber?: number;
  ImageTags?: Record<string, string>;
  BackdropImageTags?: string[];
  UserData?: UserItemData;
  MediaSources?: MediaSource[];
}

export interface MediaStream {
  Index: number;
  Type: string;
  Codec?: string;
  Language?: string;
  DisplayTitle?: string;
  IsDefault?: boolean;
  IsForced?: boolean;
}

export interface MediaSource {
  Id: string;
  Container?: string;
  Path?: string;
  SupportsDirectPlay?: boolean;
  SupportsDirectStream?: boolean;
  SupportsTranscoding?: boolean;
  TranscodingUrl?: string;
  MediaStreams?: MediaStream[];
  DefaultAudioStreamIndex?: number;
  DefaultSubtitleStreamIndex?: number;
}

export interface PlaybackInfoResponse {
  MediaSources: MediaSource[];
  PlaySessionId?: string;
  ErrorCode?: string;
}

export interface QueryResult<T> {
  Items: T[];
  TotalRecordCount?: number;
}

export function normalizeServerUrl(input: string): string {
  let url = input.trim();
  if (!url) {
    throw new Error("Enter a server address.");
  }
  if (!/^https?:\/\//i.test(url)) {
    url = `http://${url}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("That server address is not valid.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Use an http or https server address.");
  }
  return `${parsed.protocol}//${parsed.host}${parsed.pathname}`.replace(/\/+$/, "");
}

export function authHeader(token?: string): string {
  const parts = [
    `Client="${APP_NAME}"`,
    `Device="LG webOS"`,
    `DeviceId="${getDeviceId()}"`,
    `Version="${APP_VERSION}"`,
  ];
  if (token) parts.push(`Token="${token}"`);
  return `MediaBrowser ${parts.join(", ")}`;
}

export class JellyfinClient {
  constructor(
    public serverUrl: string,
    public token = "",
    public userId = "",
  ) {}

  imageUrl(itemId: string, tag?: string, maxWidth = 400): string {
    const params = new URLSearchParams({
      maxWidth: String(maxWidth),
      quality: "90",
    });
    if (tag) params.set("tag", tag);
    if (this.token) params.set("api_key", this.token);
    return `${this.serverUrl}/Items/${itemId}/Images/Primary?${params.toString()}`;
  }

  userImageUrl(user: PublicUser): string | null {
    if (!user.PrimaryImageTag) return null;
    return `${this.serverUrl}/Users/${user.Id}/Images/Primary?tag=${encodeURIComponent(user.PrimaryImageTag)}`;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("X-Emby-Authorization", authHeader(this.token));
    if (this.token) headers.set("X-Emby-Token", this.token);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    const response = await fetch(`${this.serverUrl}${path}`, { ...init, headers });
    if (!response.ok) {
      throw new Error(`Server request failed (${response.status}).`);
    }
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  getPublicInfo(): Promise<PublicSystemInfo> {
    return this.request<PublicSystemInfo>("/System/Info/Public");
  }

  getPublicUsers(): Promise<PublicUser[]> {
    return this.request<PublicUser[]>("/Users/Public");
  }

  async authenticate(username: string, password: string): Promise<{ token: string; userId: string; userName: string }> {
    const result = await this.request<{
      AccessToken: string;
      User: { Id: string; Name: string };
    }>("/Users/AuthenticateByName", {
      method: "POST",
      body: JSON.stringify({ Username: username, Pw: password }),
    });
    return {
      token: result.AccessToken,
      userId: result.User.Id,
      userName: result.User.Name,
    };
  }

  getResumeItems(): Promise<QueryResult<BaseItem>> {
    const params = new URLSearchParams({
      MediaTypes: "Video",
      Limit: "16",
      Fields: "Overview,PrimaryImageAspectRatio",
      EnableImageTypes: "Primary",
    });
    return this.request(`/Users/${this.userId}/Items/Resume?${params.toString()}`);
  }

  getNextUp(): Promise<QueryResult<BaseItem>> {
    const params = new URLSearchParams({
      UserId: this.userId,
      Limit: "16",
      Fields: "Overview",
      EnableImageTypes: "Primary",
    });
    return this.request(`/Shows/NextUp?${params.toString()}`);
  }

  getLatest(includeItemTypes: string): Promise<BaseItem[]> {
    const params = new URLSearchParams({
      IncludeItemTypes: includeItemTypes,
      Limit: "16",
      Fields: "Overview",
      EnableImageTypes: "Primary",
    });
    return this.request(`/Users/${this.userId}/Items/Latest?${params.toString()}`);
  }

  getItem(itemId: string): Promise<BaseItem> {
    const params = new URLSearchParams({
      Fields: "Overview,MediaSources,MediaStreams",
    });
    return this.request(`/Users/${this.userId}/Items/${itemId}?${params.toString()}`);
  }

  getPlaybackInfo(itemId: string): Promise<PlaybackInfoResponse> {
    return this.request(`/Items/${itemId}/PlaybackInfo`, {
      method: "POST",
      body: JSON.stringify({
        UserId: this.userId,
        AutoOpenLiveStream: true,
        DeviceProfile: webosDeviceProfile(),
      }),
    });
  }

  reportPlayback(kind: "Playing" | "Progress" | "Stopped", body: Record<string, unknown>): Promise<void> {
    const path =
      kind === "Playing"
        ? "/Sessions/Playing"
        : kind === "Progress"
          ? "/Sessions/Playing/Progress"
          : "/Sessions/Playing/Stopped";
    return this.request(path, { method: "POST", body: JSON.stringify(body) });
  }
}

export function webosDeviceProfile(): Record<string, unknown> {
  return {
    Name: "Betterfin webOS",
    MaxStreamingBitrate: 120_000_000,
    MusicStreamingTranscodingBitrate: 384_000,
    DirectPlayProfiles: [
      { Container: "mp4,m4v", Type: "Video", VideoCodec: "h264,hevc,mpeg4", AudioCodec: "aac,mp3,ac3,eac3" },
      { Container: "webm", Type: "Video", VideoCodec: "vp8,vp9", AudioCodec: "vorbis,opus" },
      { Container: "mp3", Type: "Audio" },
    ],
    TranscodingProfiles: [
      {
        Container: "ts",
        Type: "Video",
        VideoCodec: "h264",
        AudioCodec: "aac",
        Protocol: "hls",
        Context: "Streaming",
        MaxAudioChannels: "6",
      },
    ],
    ContainerProfiles: [],
    CodecProfiles: [],
    SubtitleProfiles: [
      { Format: "vtt", Method: "External" },
      { Format: "srt", Method: "External" },
    ],
  };
}

export function pickPlaybackSource(info: PlaybackInfoResponse): {
  mediaSource: MediaSource;
  playMethod: "DirectPlay" | "Transcode";
  urlPath: string;
} {
  const source = info.MediaSources?.[0];
  if (!source) {
    throw new Error("The server did not return a playable source.");
  }
  if (source.SupportsDirectPlay) {
    const container = (source.Container || "mp4").split(",")[0];
    return {
      mediaSource: source,
      playMethod: "DirectPlay",
      urlPath: `/Videos/${source.Id}/stream.${container}?Static=true&MediaSourceId=${encodeURIComponent(source.Id)}`,
    };
  }
  if (source.TranscodingUrl) {
    return {
      mediaSource: source,
      playMethod: "Transcode",
      urlPath: source.TranscodingUrl,
    };
  }
  throw new Error("This title cannot be played on this TV.");
}

export function absoluteMediaUrl(serverUrl: string, path: string, token: string): string {
  const url = path.startsWith("http") ? path : `${serverUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const join = url.includes("?") ? "&" : "?";
  return `${url}${join}api_key=${encodeURIComponent(token)}`;
}
