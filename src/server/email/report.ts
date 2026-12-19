import { ATS_CATEGORIES, type AtsResult } from "@/lib/ats";
import type { ConversationSummary } from "@/lib/conversation";
import {
  type EvidencePoint,
  type InterviewReport,
  SKILL_KEYS,
  SKILLS,
  type TurnFeedback,
} from "@/lib/interview";
import { emailLayout, escapeHtml } from "./layout";
import type { Email } from "./send-email";

type Item = { title?: string; text: string };

export type ReportContent = {
  title: string;
  /** Out of 100. Conversations have no score. */
  score?: number;
  sections: { heading: string; items: Item[] }[];
};

const evidence = ({ point, quote }: EvidencePoint): Item => ({
  text: quote ? `${point} You said: “${quote}”` : point,
});
const change = (item: { original: string; corrected: string }) =>
  `${item.original} → ${item.corrected}`;

export function interviewContent(
  role: string,
  report: InterviewReport,
  answers: { question: string; answer: string; feedback: TurnFeedback }[],
): ReportContent {
  return {
    title: `Interview: ${role}`,
    score: report.overall,
    sections: [
      {
        heading: "Skills, out of 100",
        items: SKILL_KEYS.map((skill) => ({
          text: `${SKILLS[skill]}: ${report.skills[skill]}`,
        })),
      },
      {
        heading: "Work on these",
        items: report.improvements.map(({ title, action }) => ({ title, text: action })),
      },
      { heading: "Strengths", items: report.strengths.map(evidence) },
      { heading: "Weaknesses", items: report.weaknesses.map(evidence) },
      ...answers.map(({ question, answer, feedback }) => ({
        heading: question,
        items: [
          { title: "Your answer", text: answer },
          ...(feedback.factErrors ?? []).map(({ quote, correct }) => ({
            title: "Not correct",
            text: `“${quote}”\n${correct}`,
          })),
          ...feedback.missing.map((point) => ({ title: "Missing", ...evidence(point) })),
          ...feedback.corrections.map((item) => ({
            title: "Language",
            text: change(item),
          })),
          ...(feedback.sampleAnswer
            ? [{ title: "A stronger version", text: feedback.sampleAnswer }]
            : []),
        ],
      })),
    ],
  };
}

export const conversationContent = (
  topic: string,
  { fluency, patterns, vocabulary, tips }: ConversationSummary,
): ReportContent => ({
  title: `Conversation: ${topic}`,
  sections: [
    { heading: "How you talked", items: [{ text: fluency }] },
    {
      heading: "Practise these",
      items: tips.map(({ title, action }) => ({ title, text: action })),
    },
    {
      heading: "Grammar patterns",
      items: patterns.map(({ name, rule, examples }) => ({
        title: name,
        text: [rule, ...examples.map(change)].join("\n"),
      })),
    },
    {
      heading: "Better words",
      items: vocabulary.map(({ said, better, reason }) => ({
        title: `${said} → ${better}`,
        text: reason,
      })),
    },
  ],
});

export const atsContent = (
  name: string,
  { score, categories, checks, missing }: AtsResult,
): ReportContent => ({
  title: `Resume check: ${name}`,
  score,
  sections: [
    {
      heading: "Scores",
      items: categories.map(({ key, score: points, max }) => ({
        text: `${ATS_CATEGORIES[key].label}: ${points} of ${max}`,
      })),
    },
    {
      heading: "Skills your resume does not show",
      items: missing.map((skill) => ({ text: skill.name })),
    },
    {
      heading: "What to fix",
      items: checks
        .filter(({ met }) => met < 1)
        .map(({ title, fix }) => ({ title, text: fix })),
    },
  ],
});

/** Everything in a report can contain the user's own words, so all of it is escaped. */
export function reportEmail(to: string, content: ReportContent, url: string): Email {
  const { title, score } = content;
  const sections = content.sections.filter(({ items }) => items.length > 0);
  const html = (text: string) => escapeHtml(text).replaceAll("\n", "<br>");

  return {
    to,
    subject: `Your Intervu report: ${title.replace(/\s+/g, " ")}`,
    text: [
      title,
      ...(score === undefined ? [] : [`Score: ${score} out of 100`]),
      ...sections.map(({ heading, items }) =>
        [
          heading.toUpperCase(),
          ...items.map((item) =>
            item.title ? `${item.title}: ${item.text}` : item.text,
          ),
        ].join("\n"),
      ),
      `Open the full report: ${url}`,
    ].join("\n\n"),
    html: emailLayout(
      [
        `<h1 style="margin:28px 0 0;font-size:24px;line-height:1.3">${html(title)}</h1>`,
        score === undefined
          ? ""
          : `<p style="margin:20px 0 0;padding:18px;background:#ffe45c;border-radius:12px;font-size:34px;font-weight:bold">${score} <span style="font-size:16px;font-weight:normal">out of 100</span></p>`,
        ...sections.map(
          ({ heading, items }) =>
            `<h2 style="margin:32px 0 0;padding-top:20px;border-top:2px solid #11142b;font-size:18px;line-height:1.4">${html(heading)}</h2>${items
              .map(
                (item) =>
                  `<p style="margin:12px 0 0;font-size:15px;line-height:1.5">${item.title ? `<strong>${html(item.title)}</strong><br>` : ""}${html(item.text)}</p>`,
              )
              .join("")}`,
        ),
        `<p style="margin:32px 0 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 22px;background:#11142b;border-radius:12px;color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none">Open the full report</a></p>`,
      ].join("\n"),
      600,
    ),
  };
}
