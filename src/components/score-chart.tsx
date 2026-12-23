import Link from "next/link";
import { formatDate } from "@/components/session-list";

export type ScorePoint = {
  id: string;
  href: string;
  label: string;
  createdAt: Date;
  /** 0 to 100. */
  value: number;
};

/** Space on both sides, so that the first and last dots are not cut off. */
const SIDE = 4;

/**
 * Scores of sessions in order. Each point is a link with a tooltip for mouse and keyboard.
 * Positions are percentages, so it fits every width without JavaScript.
 */
export function ScoreChart({
  points,
  name,
  small = false,
}: {
  points: ScorePoint[];
  name: string;
  /** Without axes, for several charts next to each other. */
  small?: boolean;
}) {
  const step = points.length > 1 ? (100 - 2 * SIDE) / (points.length - 1) : 0;
  const placed = points.map((point, index) => ({
    ...point,
    x: SIDE + index * step,
    y: 100 - point.value,
  }));
  const last = placed[placed.length - 1];
  /** The hover area of these points must stay inside the chart. */
  const isEnd = (index: number) => index === 0 || index === placed.length - 1;

  return (
    <div
      role="group"
      aria-label={`${name}, ${points.length} results`}
      className={small ? "" : "pl-9"}
    >
      <div className={`relative ${small ? "h-16" : "h-56"}`}>
        {!small &&
          [100, 50, 0].map((tick) => (
            <div
              key={tick}
              aria-hidden
              className="absolute inset-x-0 border-t border-border"
              style={{ top: `${100 - tick}%` }}
            >
              <span className="absolute right-full -translate-y-1/2 pr-2 text-sm text-muted-foreground tabular-nums">
                {tick}
              </span>
            </div>
          ))}
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <polyline
            points={placed.map(({ x, y }) => `${x},${y}`).join(" ")}
            fill="none"
            stroke="var(--chart-1)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {placed.map(({ id, href, label, createdAt, value, x, y }, index) => (
          <Link
            key={id}
            href={href}
            aria-label={`${value} out of 100, ${label}, ${formatDate(createdAt)}`}
            className="group absolute inset-y-0 -translate-x-1/2 outline-none hover:z-10 focus-visible:z-10"
            style={{
              left: `${x}%`,
              width: `${isEnd(index) ? 2 * SIDE : step}%`,
              // At least 24 px, the smallest tap target that is easy to hit.
              minWidth: "1.5rem",
            }}
          >
            <span className="absolute inset-y-0 left-1/2 w-px bg-foreground opacity-0 group-hover:opacity-40 group-focus-visible:opacity-40" />
            <span
              className="absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--chart-1)] ring-2 ring-card group-hover:size-3.5 group-focus-visible:size-3.5 group-focus-visible:ring-4 group-focus-visible:ring-ring"
              style={{ top: `${y}%` }}
            />
            <span
              className={`pointer-events-none absolute bottom-full mb-2 hidden w-max max-w-56 rounded-xl bg-foreground px-3.5 py-2 text-sm text-background group-hover:block group-focus-visible:block ${
                x < 35 ? "left-0" : x > 65 ? "right-0" : "left-1/2 -translate-x-1/2"
              }`}
            >
              <strong className="block text-lg">{value}</strong>
              <span className="block break-words">{label}</span>
              {formatDate(createdAt)}
            </span>
          </Link>
        ))}
        {!small && (
          <span
            aria-hidden
            className="pointer-events-none absolute -translate-x-1/2 text-lg font-bold"
            // Above the last dot, or below it when there is no room.
            style={{
              left: `${last.x}%`,
              top: `calc(${last.y}% ${last.y > 15 ? "- 2.4rem" : "+ 0.6rem"})`,
            }}
          >
            {last.value}
          </span>
        )}
      </div>
      {!small && (
        <p
          aria-hidden
          className="mt-3 flex justify-between text-sm text-muted-foreground"
        >
          <span>{formatDate(points[0].createdAt)}</span>
          <span>{formatDate(last.createdAt)}</span>
        </p>
      )}
    </div>
  );
}
