import { isRecord } from "../shared/http";
import { isSafeImageUrl, type NowPlayingResponse } from "../shared/spotify";

// Spotify's medium image is close to twice the displayed artwork width.
const ALBUM_ART_TARGET_PX = 300;
const FALLBACK_TEXT = "Unknown";

function pickAlbumImage(value: unknown): string {
  if (!Array.isArray(value)) return "";
  const images: unknown[] = value;
  let bestFit: { width: number; url: string } | null = null;
  let largest: { width: number; url: string } | null = null;
  let fallback = "";
  for (const img of images) {
    if (!isRecord(img) || typeof img.url !== "string") continue;
    const url = img.url.trim();
    if (!isSafeImageUrl(url)) continue;
    fallback ||= url;
    const width = img.width;
    if (typeof width !== "number" || !Number.isFinite(width) || width <= 0)
      continue;
    if (width >= ALBUM_ART_TARGET_PX) {
      if (!bestFit || width < bestFit.width) bestFit = { width, url };
    } else if (!largest || width > largest.width) {
      largest = { width, url };
    }
  }
  return bestFit?.url ?? largest?.url ?? fallback;
}

function optionalString(value: unknown): string {
  if (value == null) return "";
  if (typeof value !== "string") {
    throw new Error("Spotify response contains an invalid text field");
  }
  return value.trim();
}

function optionalMilliseconds(value: unknown): number | undefined {
  if (value == null) return undefined;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("Spotify response contains an invalid numeric field");
  }
  return value;
}

export function parseSpotifyPlayback(data: unknown): NowPlayingResponse {
  if (!isRecord(data) || typeof data.is_playing !== "boolean") {
    throw new Error("Spotify API returned an invalid response");
  }

  if (data.item == null || data.currently_playing_type !== "track") {
    return { isPlaying: false };
  }

  const item = data.item;
  if (!isRecord(item)) {
    throw new Error("Spotify API returned an invalid track");
  }
  const album = isRecord(item.album) ? item.album : undefined;
  const externalUrls = isRecord(item.external_urls)
    ? item.external_urls
    : undefined;
  const names: string[] = [];
  if (item.artists != null) {
    if (!Array.isArray(item.artists)) {
      throw new Error("Spotify API returned invalid artists");
    }
    const artists: unknown[] = item.artists;
    for (const artist of artists) {
      if (!isRecord(artist)) {
        throw new Error("Spotify API returned an invalid artist");
      }
      const name = optionalString(artist.name);
      if (name) names.push(name);
    }
  }

  return {
    isPlaying: data.is_playing,
    title: optionalString(item.name) || FALLBACK_TEXT,
    artist: names.join(", ") || FALLBACK_TEXT,
    album: optionalString(album?.name) || FALLBACK_TEXT,
    albumArt: pickAlbumImage(album?.images),
    songUrl: optionalString(externalUrls?.spotify),
    progress: optionalMilliseconds(data.progress_ms) ?? 0,
    duration: optionalMilliseconds(item.duration_ms) ?? 0,
  };
}
