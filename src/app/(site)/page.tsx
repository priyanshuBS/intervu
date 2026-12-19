import Link from "next/link";
import { AnswerDemo } from "@/components/site/answer-demo";
import { LinkButton } from "@/components/link-button";

const container = "mx-auto w-full max-w-6xl px-5 sm:px-8";

// Must match the weights used by the resume checker.
const resumeWeights = [
  { label: "Keywords and skills", points: 35 },
  { label: "Parsing and formatting", points: 20 },
  { label: "Achievements and action verbs", points: 20 },
  { label: "Contact details and sections", points: 15 },
  { label: "Length, dates and consistency", points: 10 },
];

const reportSections = [
  {
    title: "Judged against your words",
    text: "Relevance, depth, structure, clarity, grammar and communication each get a score. Every criticism quotes the sentence it is about.",
  },
  {
    title: "Counted, not guessed",
    text: "Speaking pace and filler words are measured from your recording. The resume score follows fixed rules, so the same resume always gets the same score.",
  },
  {
    title: "Fixes you can use",
    text: "You get the three changes that matter most, grammar corrections with the reason, and a better answer built only from your real experience.",
  },
];

const dataPromises = [
  {
    title: "Your resume file is not kept",
    text: "The text is read once and saved to your account. The PDF or Word file itself is discarded.",
  },
  {
    title: "Recordings are not kept",
    text: "Audio is turned into text and then dropped. Only the transcript is saved to your account.",
  },
  {
    title: "You can delete everything",
    text: "Remove one session, or your whole account with all of its data.",
  },
];

const questions = [
  {
    question: "What does it cost?",
    answer:
      "Nothing. Intervu is free. To keep it that way, each account has a daily limit on practice. If you reach it in the middle of an interview, your progress is saved and you can finish later.",
  },
  {
    question: "Do I need a microphone?",
    answer:
      "No. You can type every answer. If you do speak, you also get feedback on pace and filler words.",
  },
  {
    question: "Is the resume score the one employers see?",
    answer:
      "No. Each company uses its own software and there is no universal score. Ours is an estimate that shows what commonly goes wrong and how to fix it.",
  },
  {
    question: "Will it tell me to add skills I do not have?",
    answer:
      "No. It lists keywords missing from your resume and tells you to add only the ones that are true for you.",
  },
  {
    question: "Why is the feedback so strict?",
    answer:
      "Polite feedback does not change how you answer. Intervu stays neutral during the interview, as a real interviewer would, and gives you the full report at the end.",
  },
];

export default function LandingPage() {
  return (
    <>
      <section className={`${container} pt-16 pb-20 sm:pt-24`}>
        <div className="grid items-end gap-8 lg:grid-cols-[1.6fr_1fr] lg:gap-12">
          <h1 className="text-5xl leading-[1.04] font-bold sm:text-6xl lg:text-7xl">
            Find the weak spots before the interviewer does.
          </h1>
          <div>
            <p className="max-w-md text-lg text-muted-foreground">
              Practise interviews out loud or in writing. Get strict feedback that points
              to the exact words holding you back.
            </p>
            <LinkButton href="/sign-in" size="xl" className="mt-6">
              Start practising free
            </LinkButton>
          </div>
        </div>
        <div className="mt-14">
          <AnswerDemo />
          <p className="mt-3 text-sm text-muted-foreground">
            Select a highlighted phrase to see the note on it.
          </p>
        </div>
      </section>

      <section id="practice" className="bg-ink text-ink-foreground">
        <div className={`${container} py-20 sm:py-24`}>
          <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">
            An interviewer that has read your resume
          </h2>
          <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
            <div className="space-y-5 text-lg text-ink-muted">
              <p>
                Choose a role, paste the job description and pick HR, technical,
                behavioral or mixed. The questions come from what you wrote and what the
                job asks for.
              </p>
              <p>
                Give a vague answer and you get a follow-up, just as you would in the
                room. Every answer is saved as you go, so you can close the tab and come
                back.
              </p>
            </div>
            <ol aria-label="Example interview exchange" className="space-y-6 text-lg">
              <li className="max-w-lg">
                <span className="text-sm text-ink-muted">Interviewer</span>
                <p className="mt-1">
                  Your resume says you led a migration to PostgreSQL. What was the hardest
                  part?
                </p>
              </li>
              <li className="ml-auto max-w-md border-r-2 border-marker pr-4 text-right">
                <span className="text-sm text-ink-muted">You</span>
                <p className="mt-1">Mostly the data. There was a lot of it.</p>
              </li>
              <li className="max-w-lg">
                <span className="text-sm text-ink-muted">Interviewer</span>
                <p className="mt-1">
                  How much data was it, and how did you check that nothing was lost?
                </p>
              </li>
            </ol>
          </div>
        </div>
      </section>

      <section
        className={`${container} grid gap-16 py-20 sm:py-24 lg:grid-cols-2 lg:gap-20`}
      >
        <div>
          <h2 className="text-3xl font-bold">Check your resume first</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Compare it with a job description and see each failed check, the evidence for
            it and how to fix it. Here is how the 100 points are split.
          </p>
          <dl className="mt-8 space-y-4">
            {resumeWeights.map(({ label, points }) => (
              <div
                key={label}
                className="flex justify-between gap-4 bg-[linear-gradient(var(--primary),var(--primary)),linear-gradient(var(--muted),var(--muted))] bg-[position:left_bottom] bg-no-repeat pb-3"
                style={{ backgroundSize: `${(points / 35) * 100}% 6px, 100% 6px` }}
              >
                <dt>{label}</dt>
                <dd className="font-semibold tabular-nums">{points}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div>
          <h2 className="text-3xl font-bold">Or just have a conversation</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Talk about daily life, introduce yourself or rehearse a group discussion.
            Corrections stay separate from the chat, so the conversation keeps moving.
          </p>
          <div className="mt-8 space-y-4">
            <p className="ml-auto w-fit max-w-sm rounded-2xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground">
              Yesterday I have met my new manager.
            </p>
            <p className="ml-auto max-w-sm rounded-lg border border-dashed px-4 py-3 text-sm">
              <del className="text-muted-foreground">I have met</del>{" "}
              <ins className="rounded-sm bg-marker px-1 text-marker-foreground no-underline">
                I met
              </ins>
              <span className="mt-1 block text-muted-foreground">
                “Yesterday” is a finished time, so use the simple past.
              </span>
            </p>
            <p className="w-fit max-w-sm rounded-2xl rounded-bl-sm bg-muted px-4 py-3">
              Nice! What was your first impression of them?
            </p>
          </div>
        </div>
      </section>

      <section id="feedback" className="border-y bg-card">
        <div className={`${container} py-20 sm:py-24`}>
          <h2 className="max-w-xl text-3xl font-bold sm:text-4xl">
            A report that shows its evidence
          </h2>
          <div className="mt-12 divide-y border-y">
            {reportSections.map(({ title, text }) => (
              <div
                key={title}
                className="grid gap-2 py-7 md:grid-cols-[1fr_1.6fr] md:gap-10"
              >
                <h3 className="text-xl font-semibold">{title}</h3>
                <p className="text-lg text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="privacy" className={`${container} py-20 sm:py-24`}>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
          <div>
            <h2 className="text-3xl font-bold">Practice is private</h2>
            <p className="mt-4 text-muted-foreground">
              Read the{" "}
              <Link
                href="/privacy"
                className="font-medium text-primary underline underline-offset-4"
              >
                privacy policy
              </Link>{" "}
              for the details.
            </p>
          </div>
          <dl className="space-y-7">
            {dataPromises.map(({ title, text }) => (
              <div key={title}>
                <dt className="text-lg font-semibold">{title}</dt>
                <dd className="mt-1 text-muted-foreground">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="questions" className={`${container} pb-20 sm:pb-24`}>
        <div className="grid gap-8 lg:grid-cols-[1fr_1.6fr]">
          <h2 className="text-3xl font-bold">Questions</h2>
          <div className="divide-y border-y">
            {questions.map(({ question, answer }) => (
              <details key={question} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  {question}
                  <span
                    aria-hidden
                    className="text-2xl leading-none text-primary transition-transform group-open:rotate-45 motion-reduce:transition-none"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-prose pb-6 text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ink text-ink-foreground">
        <div
          className={`${container} flex flex-col items-start gap-8 py-16 md:flex-row md:items-center md:justify-between`}
        >
          <h2 className="max-w-xl text-3xl font-bold sm:text-4xl">
            Your next interview should not be your first attempt.
          </h2>
          <LinkButton
            href="/sign-in"
            size="xl"
            className="bg-marker text-marker-foreground hover:bg-marker/85"
          >
            Start practising free
          </LinkButton>
        </div>
      </section>
    </>
  );
}
