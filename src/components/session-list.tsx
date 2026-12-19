import Link from "next/link";
import { type ConversationStatus, type Topic, topicTitle } from "@/lib/conversation";
import {
  DIFFICULTIES,
  type Difficulty,
  INTERVIEW_TYPES,
  type InterviewStatus,
  type InterviewType,
} from "@/lib/interview";
import { type Accent, ACCENTS } from "@/lib/pronunciation";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });
export const formatDate = (date: Date) => dateFormat.format(date);

export type SessionRow = {
  id: string;
  href: string;
  title: string;
  detail: string;
  createdAt: Date;
  /** A score, or what to do next. */
  result: number | string;
};

export const interviewRow = (interview: {
  id: string;
  role: string;
  type: InterviewType;
  difficulty: Difficulty;
  questionCount: number;
  status: InterviewStatus;
  overallScore: number | null;
  createdAt: Date;
}): SessionRow => ({
  id: interview.id,
  href: `/interviews/${interview.id}`,
  title: interview.role,
  detail: `${INTERVIEW_TYPES[interview.type].label}, ${DIFFICULTIES[interview.difficulty].label.toLowerCase()}, ${interview.questionCount} questions`,
  createdAt: interview.createdAt,
  result:
    interview.status === "active"
      ? "Continue"
      : (interview.overallScore ?? "Finish report"),
});

const CONVERSATION_RESULT: Record<ConversationStatus, string> = {
  active: "Continue",
  finished: "Get the summary",
  summarised: "See the summary",
};

export const conversationRow = (conversation: {
  id: string;
  topic: Topic;
  customTopic: string;
  status: ConversationStatus;
  createdAt: Date;
}): SessionRow => ({
  id: conversation.id,
  href: `/conversations/${conversation.id}`,
  title: topicTitle(conversation),
  detail: "Conversation",
  createdAt: conversation.createdAt,
  result: CONVERSATION_RESULT[conversation.status],
});

export const atsRow = (check: {
  id: string;
  isGeneral: boolean;
  jobTitle: string | null;
  fileName: string;
  score: number;
  createdAt: Date;
}): SessionRow => ({
  id: check.id,
  href: `/ats/${check.id}`,
  title: check.isGeneral
    ? "General resume check"
    : (check.jobTitle ?? "Match with the job"),
  detail: check.fileName,
  createdAt: check.createdAt,
  result: check.score,
});

const MAX_TITLE = 70;

export const pronunciationRow = (check: {
  id: string;
  text: string;
  accent: Accent;
  score: number;
  createdAt: Date;
}): SessionRow => ({
  id: check.id,
  href: `/pronunciation/${check.id}`,
  title:
    check.text.length > MAX_TITLE
      ? `${check.text.slice(0, MAX_TITLE).trimEnd()}…`
      : check.text,
  detail: ACCENTS[check.accent].label,
  createdAt: check.createdAt,
  result: check.score,
});

export function SessionList({ rows }: { rows: SessionRow[] }) {
  return (
    <ul className="border-t-2 border-foreground">
      {rows.map(({ id, href, title, detail, createdAt, result }) => (
        <li key={id} className="border-b-2 border-foreground">
          <Link
            href={href}
            className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 rounded-sm py-6 outline-none hover:bg-muted focus-visible:ring-4 focus-visible:ring-ring sm:px-4"
          >
            <span className="min-w-0 text-xl font-bold break-words">{title}</span>
            <span className="row-span-2 text-right font-bold">
              {typeof result === "number" ? (
                <span className="display text-4xl tabular-nums">
                  {result}
                  <span className="sr-only"> out of 100</span>
                </span>
              ) : (
                result
              )}
            </span>
            <span className="min-w-0 break-words text-muted-foreground">
              {detail},{" "}
              <time dateTime={createdAt.toISOString()}>{formatDate(createdAt)}</time>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
