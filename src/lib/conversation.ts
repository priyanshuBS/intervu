import { z } from "zod";
import type { Correction } from "@/lib/interview";

export const TOPICS = {
  daily: { label: "Daily life", hint: "Food, plans, weekends" },
  introduction: { label: "Introduce yourself", hint: "Who you are and what you do" },
  workplace: { label: "Workplace", hint: "Meetings, updates, colleagues" },
  discussion: { label: "Group discussion", hint: "Give and defend an opinion" },
  custom: { label: "Your own topic", hint: "Anything you like" },
} as const;

export type Topic = keyof typeof TOPICS;
export type ConversationStatus = "active" | "finished" | "summarised";

/** The conversation ends by itself after this many replies. */
export const MAX_REPLIES = 30;

export const conversationSetupSchema = z
  .object({
    topic: z.enum(Object.keys(TOPICS) as [Topic, ...Topic[]], {
      error: "Choose a topic.",
    }),
    customTopic: z
      .string()
      .trim()
      .max(120, "Keep your topic under 120 characters.")
      .default(""),
  })
  .refine(({ topic, customTopic }) => topic !== "custom" || customTopic.length >= 2, {
    error: "Write the topic you want to talk about.",
  })
  // A topic typed before choosing another one must not be used.
  .transform((setup) =>
    setup.topic === "custom" ? setup : { ...setup, customTopic: "" },
  );

export type ConversationSetup = z.infer<typeof conversationSetupSchema>;

export const topicTitle = (setup: { topic: Topic; customTopic: string }) =>
  setup.customTopic || TOPICS[setup.topic].label;

export type ConversationSummary = {
  /** Mistakes of the same kind, with examples from the user's own replies. */
  patterns: {
    name: string;
    rule: string;
    examples: Pick<Correction, "original" | "corrected">[];
  }[];
  vocabulary: { said: string; better: string; reason: string }[];
  fluency: string;
  tips: { title: string; action: string }[];
};
