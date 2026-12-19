const DAY_MS = 24 * 60 * 60 * 1000;
export const DAYS_SHOWN = 14;

/** The calendar day in a time zone, such as "2026-12-20". */
export function dayIn(timeZone: string, time: number): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(time);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Works on plain dates, so clock changes cannot skip or repeat a day. */
const dayBefore = (day: string) =>
  new Date(Date.parse(day) - DAY_MS).toISOString().slice(0, 10);

export type Streak = {
  /** Days in a row until today, or until yesterday when today has no practice yet. */
  current: number;
  best: number;
  practisedToday: boolean;
  /** The latest days, oldest first. */
  days: { day: string; practised: boolean }[];
};

export function calculateStreak(
  times: number[],
  timeZone: string,
  today: string,
): Streak {
  const practised = new Set(times.map((time) => dayIn(timeZone, time)));
  const lengthUntil = (last: string) => {
    let length = 0;
    for (let day = last; practised.has(day); day = dayBefore(day)) length++;
    return length;
  };
  const practisedToday = practised.has(today);

  const days: Streak["days"] = [];
  for (let day = today; days.length < DAYS_SHOWN; day = dayBefore(day)) {
    days.unshift({ day, practised: practised.has(day) });
  }
  return {
    current: lengthUntil(practisedToday ? today : dayBefore(today)),
    best: Math.max(0, ...[...practised].map(lengthUntil)),
    practisedToday,
    days,
  };
}
