export const CACHE_DURATION_SECONDS = 60;

export interface Contribution {
  date: string;
  count: number;
}

export interface ContributionsResponse {
  contributions: Contribution[];
}

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && formatDate(date) === value;
}

export function parseContribution(
  date: unknown,
  count: unknown,
  seenDates: Set<string>,
): Contribution {
  if (
    !isCalendarDate(date) ||
    seenDates.has(date) ||
    typeof count !== "number" ||
    !Number.isSafeInteger(count) ||
    count < 0
  ) {
    throw new Error("GitHub API returned unexpected contribution data");
  }
  seenDates.add(date);
  return { date, count };
}
