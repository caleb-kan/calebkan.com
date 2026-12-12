import {
  FETCH_TIMEOUT_MS,
  isRecord,
  parseRetryAfterSeconds,
  readJson,
} from "../shared/http";
import { parseSpotifyPlayback } from "./spotify-track";
import type { NowPlayingResponse } from "../shared/spotify";
import type { SpotifyEnv } from "./types";

const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";
const NOW_PLAYING_ENDPOINT =
  "https://api.spotify.com/v1/me/player/currently-playing";
const MS_PER_S = 1000;
// Refresh a minute early to allow for clock skew.
const TOKEN_REFRESH_MARGIN_MS = 60 * MS_PER_S;
const MAX_PLAYBACK_ATTEMPTS = 2;
const DEFAULT_RETRY_AFTER_SECONDS = 30;
const HTTP_OK = 200;
const HTTP_NO_CONTENT = 204;
const HTTP_UNAUTHORIZED = 401;
const HTTP_METHOD_NOT_ALLOWED = 405;
const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_INTERNAL_SERVER_ERROR = 500;
const ALLOWED_METHOD = "GET";

let cachedToken: string | null = null;
let tokenExpiresAt = 0;
let tokenRequest: Promise<string> | null = null;
// Coordinate upstream backoff across visitors without caching playback responses.
let retryAt = 0;

class SpotifyRateLimitError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super("Spotify upstream rate limit");
  }
}

function cooldownRemainingSeconds(): number {
  return Math.max(0, Math.ceil((retryAt - Date.now()) / MS_PER_S));
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
): Promise<{ response: Response; data: unknown }> {
  const remaining = cooldownRemainingSeconds();
  if (remaining > 0) throw new SpotifyRateLimitError(remaining);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    // Release ignored error bodies before clearing the deadline or retrying a
    // 401. Aborting preserves the status without awaiting stream cancellation.
    if (!response.ok) controller.abort();
    if (response.status === HTTP_TOO_MANY_REQUESTS) {
      const seconds =
        parseRetryAfterSeconds(response.headers.get("Retry-After")) ??
        DEFAULT_RETRY_AFTER_SECONDS;
      retryAt = Math.max(retryAt, Date.now() + seconds * MS_PER_S);
      throw new SpotifyRateLimitError(cooldownRemainingSeconds());
    }
    // Read successful JSON bodies inside the deadline. Leave 204 responses
    // unparsed so idle playback keeps its existing behavior.
    const data: unknown =
      response.ok && response.status !== HTTP_NO_CONTENT
        ? await readJson(response, "Spotify endpoint")
        : null;
    return { response, data };
  } finally {
    clearTimeout(timeout);
  }
}

async function getAccessToken(env: SpotifyEnv): Promise<string> {
  const {
    SPOTIFY_CLIENT_ID: CLIENT_ID,
    SPOTIFY_CLIENT_SECRET: CLIENT_SECRET,
    SPOTIFY_REFRESH_TOKEN: REFRESH_TOKEN,
  } = env;
  if (!CLIENT_ID || !CLIENT_SECRET || !REFRESH_TOKEN) {
    throw new Error("Missing Spotify credentials");
  }

  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt) {
    return cachedToken;
  }
  if (tokenRequest) return tokenRequest;

  const pending = refreshAccessToken(
    CLIENT_ID,
    CLIENT_SECRET,
    REFRESH_TOKEN,
    now,
  );
  tokenRequest = pending;
  try {
    return await pending;
  } finally {
    if (tokenRequest === pending) tokenRequest = null;
  }
}

async function refreshAccessToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string,
  requestedAt: number,
): Promise<string> {
  const basic = btoa(`${clientId}:${clientSecret}`);

  const { response, data } = await fetchWithTimeout(TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });

  if (!response.ok) {
    throw new Error(`Spotify token refresh failed: ${response.status}`);
  }

  if (
    !isRecord(data) ||
    typeof data.access_token !== "string" ||
    !/^[A-Za-z0-9._~+/-]+=*$/.test(data.access_token)
  ) {
    throw new Error("Spotify token refresh returned an invalid access token");
  }

  const expiresInSeconds = data.expires_in;
  if (
    typeof expiresInSeconds !== "number" ||
    !Number.isSafeInteger(expiresInSeconds) ||
    expiresInSeconds <= 0 ||
    !Number.isSafeInteger(requestedAt + expiresInSeconds * MS_PER_S)
  ) {
    throw new Error("Spotify token refresh returned an invalid lifetime");
  }

  if (data.refresh_token) {
    console.warn(
      "Spotify issued a new refresh token. The old token may be invalid. " +
        "Update SPOTIFY_REFRESH_TOKEN immediately.",
    );
  }

  cachedToken = data.access_token;
  tokenExpiresAt =
    requestedAt + expiresInSeconds * MS_PER_S - TOKEN_REFRESH_MARGIN_MS;

  return cachedToken;
}

async function getNowPlaying(env: SpotifyEnv): Promise<NowPlayingResponse> {
  for (let attempt = 0; attempt < MAX_PLAYBACK_ATTEMPTS; attempt++) {
    const accessToken = await getAccessToken(env);
    const { response, data } = await fetchWithTimeout(NOW_PLAYING_ENDPOINT, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (response.status === HTTP_UNAUTHORIZED) {
      // A delayed rejection must not invalidate another request's newer token.
      if (cachedToken === accessToken) {
        cachedToken = null;
        tokenExpiresAt = 0;
      }
      continue;
    }
    if (response.status === HTTP_NO_CONTENT) return { isPlaying: false };
    if (!response.ok) throw new Error(`Spotify API error: ${response.status}`);
    return parseSpotifyPlayback(data);
  }
  throw new Error(
    "Spotify rejected the refreshed token. Check SPOTIFY_REFRESH_TOKEN.",
  );
}

export default async function handler(
  request: Request,
  env: SpotifyEnv,
): Promise<Response> {
  if (request.method !== ALLOWED_METHOD) {
    return Response.json(
      { error: "Method not allowed" },
      {
        status: HTTP_METHOD_NOT_ALLOWED,
        headers: { Allow: ALLOWED_METHOD, "Cache-Control": "no-store" },
      },
    );
  }

  const headers = { "Cache-Control": "no-cache, no-store, must-revalidate" };

  try {
    const nowPlaying = await getNowPlaying(env);
    return Response.json(nowPlaying, { status: HTTP_OK, headers });
  } catch (error) {
    console.error("Spotify API error:", error);
    const rateLimited = error instanceof SpotifyRateLimitError;
    return Response.json(
      { error: "Failed to fetch now playing data" },
      {
        status: rateLimited
          ? HTTP_TOO_MANY_REQUESTS
          : HTTP_INTERNAL_SERVER_ERROR,
        headers: rateLimited
          ? { ...headers, "Retry-After": String(error.retryAfterSeconds) }
          : headers,
      },
    );
  }
}
