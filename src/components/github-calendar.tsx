import { useEffect, useState } from "react";
import {
  CALENDAR_VIEW_BOX,
  CELL_CORNER_RADIUS,
  CELL_SIZE,
  getCalendarColors,
  startCalendarPolling,
  type CalendarCell,
} from "../lib/github-calendar";

interface CalendarGraphicProps {
  cells: CalendarCell[];
  isDark: boolean;
}

export function CalendarGraphic({ cells, isDark }: CalendarGraphicProps) {
  const colors = getCalendarColors(isDark);
  const total = cells.reduce((sum, cell) => sum + cell.count, 0);
  const count = `${total.toLocaleString("en-US")} ${total === 1 ? "contribution" : "contributions"}`;
  const activeDays = cells.filter((cell) => cell.count > 0).length;
  const firstDate = cells.at(0)?.date;
  const lastDate = cells.at(-1)?.date;
  const summary =
    firstDate && lastDate
      ? `${count} across ${activeDays} active ${activeDays === 1 ? "day" : "days"}, from ${firstDate} to ${lastDate}.`
      : "No contribution data available.";
  return (
    <>
      <div className="calendar-plot">
        <svg
          viewBox={CALENDAR_VIEW_BOX}
          role="img"
          aria-labelledby="gh-cal-title"
          aria-describedby="gh-cal-description"
        >
          <title id="gh-cal-title">GitHub contribution calendar</title>
          <desc id="gh-cal-description">{summary}</desc>
          {cells.map((cell) => (
            <rect
              key={cell.date}
              width={CELL_SIZE}
              height={CELL_SIZE}
              x={cell.x}
              y={cell.y}
              rx={CELL_CORNER_RADIUS}
              data-level={cell.level}
              fill={colors[cell.level]}
            >
              <title>{cell.title}</title>
            </rect>
          ))}
        </svg>
      </div>
      <div className="calendar-caption" aria-hidden="true">
        <span>{count}</span>
        <span className="calendar-key">
          Less
          <svg width="62" height="10">
            {colors.map((color, index) => (
              <rect
                key={color}
                x={index * 13}
                width="10"
                height="10"
                rx={CELL_CORNER_RADIUS}
                fill={color}
              />
            ))}
          </svg>
          More
        </span>
      </div>
    </>
  );
}

export function GithubCalendar() {
  const [cells, setCells] = useState<CalendarCell[] | null>(null);
  const [hasError, setHasError] = useState(false);
  const [isDark, setIsDark] = useState(
    () =>
      typeof document === "undefined" ||
      document.documentElement.classList.contains("dark"),
  );

  useEffect(() => {
    const updateColors = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    const observer = new MutationObserver(updateColors);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    updateColors();
    return () => observer.disconnect();
  }, []);

  useEffect(
    () =>
      startCalendarPolling({
        visibility: document,
        onUpdate: setCells,
        onError: () => setHasError(true),
      }),
    [],
  );

  return (
    <div id="github-calendar" aria-live="polite">
      {cells ? (
        <CalendarGraphic cells={cells} isDark={isDark} />
      ) : (
        <div className="calendar-plot">
          {hasError
            ? "Unable to display contributions"
            : "Loading contributions..."}
        </div>
      )}
    </div>
  );
}
