"use client";

import { CheckIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { calculateStreak, dayIn, DAYS_SHOWN } from "@/lib/streak";

function subscribe(onChange: () => void) {
  // A tab that stayed open overnight shows the new day when the user comes back.
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

const localDay = () => {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return `${timeZone} ${dayIn(timeZone, Date.now())}`;
};

/** Null on the server, which does not know the time zone of the user. */
function useStreak(times: number[]) {
  const local = useSyncExternalStore(subscribe, localDay, () => null);
  if (!local) return null;
  const [timeZone, today] = local.split(" ");
  return calculateStreak(times, timeZone, today);
}

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });

export function PracticeStreak({ times }: { times: number[] }) {
  const streak = useStreak(times);
  return (
    <section className="grid grid-cols-1 gap-10 rounded-3xl bg-periwinkle p-7 text-ink sm:p-12 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-end lg:gap-16">
      <div>
        <h2 className="text-xl font-bold">Practice streak</h2>
        <p className="display mt-3 text-7xl sm:text-8xl">
          {streak ? streak.current : "–"}
          <span className="ml-3 text-3xl">{streak?.current === 1 ? "day" : "days"}</span>
        </p>
        <p className="mt-4 min-h-14 max-w-sm text-lg">
          {streak &&
            (streak.practisedToday
              ? "You practised today. "
              : streak.current > 0
                ? "Answer one question today to keep it. "
                : "Answer one question to start. ")}
          {streak && streak.best > 0 && `Your best is ${days(streak.best)}.`}
        </p>
      </div>
      <div>
        <h3 className="mb-3 font-bold">The last {DAYS_SHOWN} days</h3>
        <ul className="grid max-w-2xl grid-cols-7 gap-2">
          {streak?.days.map(({ day, practised }) => (
            <li
              key={day}
              className={`grid min-h-18 place-items-center content-center gap-0.5 rounded-xl text-sm ${
                practised ? "bg-ink text-white" : "bg-white/55"
              }`}
            >
              <span>{weekday.format(Date.parse(day))}</span>
              <span className="font-bold">{Number(day.slice(-2))}</span>
              {practised && <CheckIcon className="size-4" aria-hidden />}
              <span className="sr-only">{practised ? "practised" : "no practice"}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** One sentence for the dashboard. */
export function StreakLine({ times }: { times: number[] }) {
  const streak = useStreak(times);
  return (
    <p className="min-h-7 text-lg font-semibold">
      {streak &&
        (streak.current === 0
          ? "Answer one question today to start a streak."
          : streak.practisedToday
            ? `${days(streak.current)} in a row, including today.`
            : `${days(streak.current)} in a row. Practise today to keep it going.`)}
    </p>
  );
}
