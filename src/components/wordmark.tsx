import { cn } from "@/lib/utils";

/** The speech-bubble tail on "vu" is the brand mark. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("display inline-flex items-center text-2xl", className)}>
      Inter
      <span className="ml-[0.06em] rounded-[0.3em] rounded-bl-none bg-sun px-[0.2em] py-[0.06em] text-ink">
        vu
      </span>
    </span>
  );
}
