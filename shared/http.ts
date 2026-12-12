export const FETCH_TIMEOUT_MS = 5000;
const MAX_RETRY_AFTER_SECONDS = 3600;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isAbortError(error: unknown): boolean {
  return isRecord(error) && error.name === "AbortError";
}

export async function readJson(
  response: Response,
  source: string,
): Promise<unknown> {
  try {
    return await response.json();
  } catch (error) {
    if (isAbortError(error)) throw error;
    // Parser errors can include parts of a private upstream response.
    throw new Error(`${source} returned a non-JSON response`);
  }
}

export function parseRetryAfterSeconds(
  header: string | null,
): number | undefined {
  if (!header || !/^\d+$/.test(header.trim())) return undefined;
  const seconds = Number(header);
  if (Number.isSafeInteger(seconds) && seconds > 0) {
    return Math.min(seconds, MAX_RETRY_AFTER_SECONDS);
  }
  return undefined;
}
