export interface SpotifyData {
  isPlaying: boolean;
  title: string;
  artist: string;
  album: string;
  albumArt: string;
  songUrl: string;
  progress: number;
  duration: number;
}

export type NowPlayingResponse = { isPlaying: false } | SpotifyData;

const SPOTIFY_LINK_HOST = "open.spotify.com";
const SPOTIFY_CDN_HOST_SUFFIX = ".scdn.co"; // Match the CSP img-src directive.

function httpsHostname(url: string): string {
  try {
    const { protocol, username, password, port, hostname } = new URL(url);
    if (protocol !== "https:" || username || password || port) return "";
    return hostname;
  } catch {
    return "";
  }
}

export function isSafeSongUrl(url: string): boolean {
  return httpsHostname(url) === SPOTIFY_LINK_HOST;
}

export function isSafeImageUrl(url: string): boolean {
  const host = httpsHostname(url);
  return (
    host.endsWith(SPOTIFY_CDN_HOST_SUFFIX) && host.split(".").every(Boolean)
  );
}
