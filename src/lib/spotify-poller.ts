import type { SpotifyData } from "../../shared/spotify";
import {
  FETCH_TIMEOUT_MS,
  isAbortError,
  parseRetryAfterSeconds,
  readJson,
} from "../../shared/http";
import {
  MAX_CONSECUTIVE_ERRORS,
  POLL_INTERVAL_ACTIVE,
  POLL_INTERVAL_BACKOFF,
  POLL_INTERVAL_IDLE,
  parseSpotifyData,
} from "./spotify";

const API_URL = "/api/now-playing";
const HTTP_TOO_MANY_REQUESTS = 429;
const MS_PER_S = 1000;

interface ScheduledTask {
  cancel(): void;
}

export interface SpotifyRuntime {
  fetch: typeof fetch;
  now(): number;
  schedule(callback: () => void, delay: number): ScheduledTask;
}

const browserRuntime: SpotifyRuntime = {
  fetch: (...args) => fetch(...args),
  now: () => Date.now(),
  schedule(callback, delay) {
    const timer = setTimeout(callback, delay);
    return { cancel: () => clearTimeout(timer) };
  },
};

export function createSpotifyPoller(
  onData: (data: SpotifyData, resumed: boolean) => void,
  runtime: SpotifyRuntime = browserRuntime,
) {
  let active = false;
  let disposed = false;
  let inFlight = false;
  let isPlaying = false;
  let consecutiveErrors = 0;
  let retryAt = 0;
  let resumedFromHidden = false;
  let nextPoll: ScheduledTask | null = null;
  let requestTimeout: ScheduledTask | null = null;
  let requestController: AbortController | null = null;

  async function fetchNowPlaying(): Promise<SpotifyData | null> {
    const controller = new AbortController();
    requestController = controller;
    const timeout = runtime.schedule(
      () => controller.abort(),
      FETCH_TIMEOUT_MS,
    );
    requestTimeout = timeout;
    try {
      const response = await runtime.fetch(API_URL, {
        signal: controller.signal,
      });
      if (!response.ok) {
        // Release the unused body before clearing the request deadline.
        controller.abort();
        if (response.status === HTTP_TOO_MANY_REQUESTS) {
          const seconds = parseRetryAfterSeconds(
            response.headers.get("Retry-After"),
          );
          if (seconds !== undefined) {
            retryAt = Math.max(retryAt, runtime.now() + seconds * MS_PER_S);
          }
        }
        throw new Error(`Spotify returned HTTP ${response.status}`);
      }
      // The deadline includes body consumption, which can stall after headers arrive.
      const data = parseSpotifyData(await readJson(response, "Spotify API"));
      consecutiveErrors = 0;
      retryAt = 0;
      return data;
    } catch (error) {
      if (disposed) return null;
      if (isAbortError(error)) {
        console.warn("Spotify API: fetch timed out");
        return null;
      }
      consecutiveErrors++;
      if (consecutiveErrors === MAX_CONSECUTIVE_ERRORS) {
        console.error(
          "Spotify API: persistent failure after",
          consecutiveErrors,
          "attempts:",
          error,
        );
      } else {
        console.warn("Spotify API error:", error);
      }
      return null;
    } finally {
      timeout.cancel();
      requestTimeout = null;
      requestController = null;
    }
  }

  function schedulePoll(delay: number) {
    nextPoll = runtime.schedule(() => {
      nextPoll = null;
      void pollOnce();
    }, delay);
  }

  async function pollOnce(): Promise<void> {
    if (!active || inFlight || disposed) return;
    const started = runtime.now();
    // Visibility changes may cancel the timer, but cannot bypass its cooldown.
    if (retryAt > started) {
      schedulePoll(retryAt - started);
      return;
    }
    inFlight = true;
    try {
      const data = await fetchNowPlaying();
      if (data === null || disposed) return;
      onData(data, resumedFromHidden);
      isPlaying = data.isPlaying;
      resumedFromHidden = false;
    } catch (error) {
      console.error("Spotify render error:", error);
      resumedFromHidden = false;
    } finally {
      inFlight = false;
      if (active && !disposed) {
        let interval = isPlaying ? POLL_INTERVAL_ACTIVE : POLL_INTERVAL_IDLE;
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          interval = POLL_INTERVAL_BACKOFF;
          resumedFromHidden = false;
        }
        const now = runtime.now();
        // Retry-After begins when response headers arrive, not at request start.
        const delay = Math.max(0, interval - (now - started), retryAt - now);
        schedulePoll(delay);
      }
    }
  }

  function stop() {
    active = false;
    nextPoll?.cancel();
    nextPoll = null;
  }

  return {
    start(resumed = false) {
      if (disposed) return;
      if (resumed) resumedFromHidden = true;
      if (active) return;
      active = true;
      void pollOnce();
    },
    stop,
    dispose() {
      disposed = true;
      stop();
      requestTimeout?.cancel();
      requestTimeout = null;
      requestController?.abort();
      requestController = null;
    },
  };
}
