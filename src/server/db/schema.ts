import { relations } from "drizzle-orm";
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { UsageKind } from "@/server/ai/usage";
import type { Accent, PronunciationScores } from "@/lib/pronunciation";
import type {
  AnswerMode,
  Correction,
  Difficulty,
  InterviewReport,
  InterviewStatus,
  InterviewType,
  TurnFeedback,
} from "@/lib/interview";
import type { SpeechStats } from "@/lib/speech";
import type { AtsResult, JobRequirements, ResumeLayout, Rewrite } from "@/lib/ats";
import type { ConversationStatus, ConversationSummary, Topic } from "@/lib/conversation";
import type { ResumeFileType, ResumeProfile } from "@/lib/resume";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

const createdAt = () => timestamptz("created_at").defaultNow().notNull();
const updatedAt = () =>
  timestamptz("updated_at")
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

// Better Auth tables. Property names must match what Better Auth expects.

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamptz("expires_at").notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamptz("access_token_expires_at"),
    refreshTokenExpiresAt: timestamptz("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("account_user_id_idx").on(table.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamptz("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

/** Shared by all server instances, so sign-in limits hold on serverless hosting. */
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

export const resumes = pgTable(
  "resumes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    fileType: text("file_type").$type<ResumeFileType>().notNull(),
    /** Known for PDFs only. */
    pageCount: integer("page_count"),
    text: text("text").notNull(),
    /** Null for resumes uploaded before this was recorded. */
    layout: jsonb("layout").$type<ResumeLayout>(),
    /** Null until the text has been summarised, for example when a usage limit was reached. */
    profile: jsonb("profile").$type<ResumeProfile>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index("resumes_user_id_created_at_idx").on(table.userId, table.createdAt)],
);

export const interviews = pgTable(
  "interviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** A copy, so the interview and its report survive changes to the resume. */
    profile: jsonb("profile").$type<ResumeProfile>().notNull(),
    role: text("role").notNull(),
    jobDescription: text("job_description").notNull(),
    type: text("type").$type<InterviewType>().notNull(),
    difficulty: text("difficulty").$type<Difficulty>().notNull(),
    questionCount: integer("question_count").notNull(),
    /** Main questions written at the start. Follow-ups use up places from the end. */
    plannedQuestions: jsonb("planned_questions").$type<string[]>().notNull(),
    /** active: answering. finished: waiting for the report. reported: done. */
    status: text("status").$type<InterviewStatus>().default("active").notNull(),
    overallScore: integer("overall_score"),
    report: jsonb("report").$type<InterviewReport>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("interviews_user_id_created_at_idx").on(table.userId, table.createdAt),
  ],
);

export const interviewTurns = pgTable(
  "interview_turns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    interviewId: uuid("interview_id")
      .notNull()
      .references(() => interviews.id, { onDelete: "cascade" }),
    /** Starts at 1. Unique per interview, so a double submit cannot ask two questions. */
    position: integer("position").notNull(),
    question: text("question").notNull(),
    isFollowUp: boolean("is_follow_up").default(false).notNull(),
    answer: text("answer"),
    /** What was heard, kept as it was even if the user edits the answer. */
    transcript: text("transcript"),
    speech: jsonb("speech").$type<SpeechStats>(),
    answerMode: text("answer_mode").$type<AnswerMode>(),
    answeredAt: timestamptz("answered_at"),
    feedback: jsonb("feedback").$type<TurnFeedback>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique("interview_turns_interview_id_position_unique").on(
      table.interviewId,
      table.position,
    ),
  ],
);

/**
 * What a job description asks for, read once and reused so that scores stay the same. Shared by
 * all users: the key is a hash, and the job description itself is not stored here.
 */
export const jobRequirements = pgTable("job_requirements", {
  hash: text("hash").primaryKey(),
  requirements: jsonb("requirements").$type<JobRequirements>().notNull(),
  createdAt: createdAt(),
});

export const atsChecks = pgTable(
  "ats_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Null after the resume was deleted. The result stays until the user deletes it. */
    resumeId: uuid("resume_id").references(() => resumes.id, { onDelete: "set null" }),
    fileName: text("file_name").notNull(),
    jobTitle: text("job_title"),
    score: integer("score").notNull(),
    result: jsonb("result").$type<AtsResult>().notNull(),
    rewrites: jsonb("rewrites").$type<Rewrite[]>(),
    createdAt: createdAt(),
  },
  (table) => [
    index("ats_checks_user_id_created_at_idx").on(table.userId, table.createdAt),
  ],
);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    topic: text("topic").$type<Topic>().notNull(),
    /** Empty unless the user wrote their own topic. */
    customTopic: text("custom_topic").notNull(),
    /** active: talking. finished: waiting for the summary. summarised: done. */
    status: text("status").$type<ConversationStatus>().default("active").notNull(),
    summary: jsonb("summary").$type<ConversationSummary>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index("conversations_user_id_created_at_idx").on(table.userId, table.createdAt),
  ],
);

/** One message from the app and the user's reply to it. */
export const conversationTurns = pgTable(
  "conversation_turns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    /** Starts at 1. Unique per conversation, so a double submit cannot add two messages. */
    position: integer("position").notNull(),
    message: text("message").notNull(),
    reply: text("reply"),
    replyMode: text("reply_mode").$type<AnswerMode>(),
    answeredAt: timestamptz("answered_at"),
    /** What was heard, kept as it was even if the user edits the reply. */
    transcript: text("transcript"),
    speech: jsonb("speech").$type<SpeechStats>(),
    correction: jsonb("correction").$type<Correction>(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique("conversation_turns_conversation_id_position_unique").on(
      table.conversationId,
      table.position,
    ),
  ],
);

/** One row per request to an AI model, used for daily limits. Holds no user content. */
export const pronunciationChecks = pgTable(
  "pronunciation_checks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    accent: text("accent").$type<Accent>().notNull(),
    score: integer("score").notNull(),
    scores: jsonb("scores").$type<PronunciationScores>().notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index("pronunciation_checks_user_id_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export const usageEvents = pgTable(
  "usage_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Kept without an owner after account deletion, so the app-wide count stays correct.
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    kind: text("kind").$type<UsageKind>().notNull(),
    purpose: text("purpose").notNull(),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    createdAt: createdAt(),
  },
  (table) => [index("usage_events_kind_created_at_idx").on(table.kind, table.createdAt)],
);

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));
