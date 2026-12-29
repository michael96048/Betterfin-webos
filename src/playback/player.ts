import type { JellyfinClient, MediaSource } from "../api/jellyfin";
import { absoluteMediaUrl, pickPlaybackSource } from "../api/jellyfin";
import { secondsToTicks, ticksToSeconds } from "../util";

export interface PlayerSession {
  itemId: string;
  mediaSource: MediaSource;
  playSessionId: string;
  playMethod: "DirectPlay" | "Transcode";
  url: string;
}

export async function preparePlayback(
  client: JellyfinClient,
  itemId: string,
): Promise<PlayerSession> {
  const info = await client.getPlaybackInfo(itemId);
  const picked = pickPlaybackSource(info);
  return {
    itemId,
    mediaSource: picked.mediaSource,
    playSessionId: info.PlaySessionId || "",
    playMethod: picked.playMethod,
    url: absoluteMediaUrl(client.serverUrl, picked.urlPath, client.token),
  };
}

export function attachSource(video: HTMLVideoElement, session: PlayerSession): void {
  video.pause();
  video.removeAttribute("src");
  video.src = session.url;
  video.load();
}

export function playbackPayload(
  session: PlayerSession,
  video: HTMLVideoElement,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    ItemId: session.itemId,
    MediaSourceId: session.mediaSource.Id,
    PlaySessionId: session.playSessionId,
    PositionTicks: secondsToTicks(video.currentTime),
    IsPaused: video.paused,
    PlayMethod: session.playMethod,
    CanSeek: true,
    ...extra,
  };
}

export function resumeSeconds(ticks?: number): number {
  return ticksToSeconds(ticks);
}

export function streamLabel(stream: { DisplayTitle?: string; Language?: string; Codec?: string; Index: number }): string {
  return stream.DisplayTitle || stream.Language || stream.Codec || `Track ${stream.Index}`;
}
