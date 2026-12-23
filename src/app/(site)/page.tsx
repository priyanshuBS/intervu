import Link from "next/link";
import { LinkButton } from "@/components/link-button";
import { LiveTake } from "@/components/site/live-take";
import { QuestionDealer } from "@/components/site/question-dealer";

const container = "mx-auto w-full max-w-7xl px-5 sm:px-8";
const sectionTitle = "display text-[clamp(2.25rem,5vw,4.25rem)]";

// Must match the weights used by the resume checker.
const resumeWeights = [
  { label: "Keywords and skills", points: 35, tone: "bg-ink text-white" },
  { label: "Parsing and formatting", points: 20, tone: "bg-blue text-white" },
  { label: "Achievements and verbs", points: 20, tone: "bg-tomato" },
  { label: "Contact and sections", points: 15, tone: "bg-periwinkle" },
  { label: "Length and dates", points: 10, tone: "bg-white" },
];

const exampleScores = [
  { skill: "Relevance", score: 7 },
  { skill: "Clarity", score: 6 },
  { skill: "Grammar", score: 8 },
  { skill: "Communication", score: 5 },
  { skill: "Structure", score: 4 },
  { skill: "Depth", score: 3 },
];

const dataFacts = [
  { thing: "Your resume file", fate: "Read once, then discarded. We save the text." },
  { thing: "Your recording", fate: "Turned into text, then discarded." },
  { thing: "Your account", fate: "Deleted with everything in it, when you say so." },
];

const questions = [
  {
    question: "What does it cost?",
    answer:
      "Nothing. To keep it free, each account has a daily limit on practice. If you reach it in the middle of an interview, your progress is saved and you can finish later.",
  },
  {
    question: "Do I have to speak?",
    answer:
      "No. You can type every answer. If you do speak, you also get feedback on pace and filler words.",
  },
  {
    question: "Is the resume score the one employers see?",
    answer:
      "No. Each company uses its own software and there is no universal score. Ours is an estimate that shows what commonly goes wrong and how to fix it.",
  },
  {
    question: "Will it invent experience for me?",
    answer:
      "Never. Better answers use only what is in your resume and what you said. If a number is missing, you are asked for it.",
  },
  {
    question: "Why is it so strict?",
    answer:
      "Because polite feedback does not change how you answer. It stays neutral during the interview, as a real interviewer would, and tells you everything at the end.",
  },
];

function Bubble({ from, children }: { from: "them" | "you"; children: React.ReactNode }) {
  return (
    <p
      className={
        from === "them"
          ? "w-fit max-w-md rounded-2xl rounded-bl-none bg-white px-5 py-3.5 text-ink"
          : "ml-auto w-fit max-w-md rounded-2xl rounded-br-none bg-blue px-5 py-3.5 text-white"
      }
    >
      <span className="sr-only">{from === "them" ? "Intervu: " : "You: "}</span>
      {children}
    </p>
  );
}

export default function LandingPage() {
  return (
    <>
      <section className="bg-blue text-white">
        <div className={`${container} pt-12 pb-16 sm:pt-16 sm:pb-24`}>
          <h1 className="display text-[clamp(3.25rem,10.5vw,9.25rem)]">
            Say it{" "}
            <span className="rounded-[0.14em] bg-sun px-[0.1em] text-ink">badly</span>
            <br />
            here first.
          </h1>
          <div className="mt-10 grid grid-cols-1 items-end gap-10 lg:mt-14 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)] lg:gap-14">
            <LiveTake />
            <div className="max-lg:row-start-1">
              <p className="max-w-md text-xl leading-snug font-medium sm:text-2xl">
                Intervu reads your resume, asks the follow-up you hoped to avoid, then
                marks up every word you said.
              </p>
              <LinkButton
                href="/sign-in"
                size="xl"
                className="mt-7 bg-sun text-ink hover:bg-white"
              >
                Start an interview, free
              </LinkButton>
            </div>
          </div>
        </div>
      </section>

      <section id="try" className="bg-periwinkle text-ink">
        <div className={`${container} py-16 sm:py-24`}>
          <h2 className="mb-6 text-xl font-bold">Answer this out loud, right now.</h2>
          <QuestionDealer />
        </div>
      </section>

      <section id="practice" className={`${container} py-20 sm:py-28`}>
        <h2 className={`${sectionTitle} max-w-4xl`}>Three ways to get less nervous</h2>
        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <article className="flex flex-col rounded-3xl bg-ink p-7 text-white dark:bg-accent sm:p-10 lg:col-span-7">
            <h3 className="display text-3xl sm:text-4xl">Mock interview</h3>
            <p className="mt-4 max-w-lg text-lg text-white/80">
              HR, technical, behavioral or mixed. Questions come from your resume and the
              job description. Vague answers get follow-ups.
            </p>
            <div className="mt-auto space-y-3 pt-10 text-lg">
              <Bubble from="them">
                You led a migration to PostgreSQL. What was the hardest part?
              </Bubble>
              <Bubble from="you">Mostly the data. There was a lot of it.</Bubble>
              <Bubble from="them">
                How much? And how did you check nothing was lost?
              </Bubble>
            </div>
          </article>

          <article className="flex flex-col rounded-3xl bg-sun p-7 text-ink sm:p-10 lg:col-span-5">
            <h3 className="display text-3xl sm:text-4xl">Resume check</h3>
            <p className="mt-4 text-lg">
              100 points, fixed rules. Every failed check shows the evidence and the fix.
            </p>
            <dl className="mt-8 flex h-96 flex-col overflow-hidden rounded-2xl">
              {resumeWeights.map(({ label, points, tone }) => (
                <div
                  key={label}
                  className={`flex items-center justify-between gap-4 px-5 font-semibold ${tone}`}
                  style={{ flexGrow: points, flexBasis: 0 }}
                >
                  <dt>{label}</dt>
                  <dd className="display text-2xl tabular-nums">{points}</dd>
                </div>
              ))}
            </dl>
          </article>

          <article className="grid grid-cols-1 gap-10 rounded-3xl bg-tomato p-7 text-ink sm:p-10 lg:col-span-12 lg:grid-cols-2">
            <div>
              <h3 className="display text-3xl sm:text-4xl">Conversation</h3>
              <p className="mt-4 max-w-md text-lg">
                Daily life, introductions, the workplace or a group discussion. Small
                corrections stay out of the chat, so you keep talking.
              </p>
            </div>
            <div className="space-y-3 text-lg">
              <Bubble from="you">Yesterday I have met my new manager.</Bubble>
              <p className="ml-auto w-fit max-w-md rounded-2xl border-2 border-dashed border-ink px-5 py-3">
                <del className="decoration-2">I have met</del>{" "}
                <ins className="rounded-md bg-sun px-1.5 font-bold no-underline">
                  I met
                </ins>{" "}
                because “yesterday” is finished.
              </p>
              <Bubble from="them">Nice! What was your first impression of them?</Bubble>
            </div>
          </article>
        </div>
      </section>

      <section id="feedback" className="bg-card">
        <div
          className={`${container} grid gap-14 py-20 sm:py-28 lg:grid-cols-[1fr_1.2fr] lg:gap-20`}
        >
          <div>
            <h2 className={sectionTitle}>Your friends said it was great. It was a 3.</h2>
            <p className="mt-7 max-w-md text-lg text-muted-foreground">
              You get six scores, the three changes that matter most, and grammar
              corrections with the reason. Every criticism quotes your own words, so you
              can check it yourself.
            </p>
          </div>
          <figure className="rounded-3xl border-2 border-foreground p-6 sm:p-9">
            <figcaption className="font-bold">
              Example report: one answer, out of 10
            </figcaption>
            <dl className="mt-6 space-y-3">
              {exampleScores.map(({ skill, score }) => (
                <div
                  key={skill}
                  className="grid grid-cols-[8.5rem_1fr_1.5rem] items-center gap-3"
                >
                  <dt>{skill}</dt>
                  <dd className="order-last text-right font-bold tabular-nums">
                    {score}
                  </dd>
                  <div aria-hidden className="h-5 rounded-md bg-muted">
                    <div
                      className={`h-full rounded-md ${score < 5 ? "bg-tomato" : "bg-primary"}`}
                      style={{ width: `${score * 10}%` }}
                    />
                  </div>
                </div>
              ))}
            </dl>
            <blockquote className="mt-8 rounded-2xl rounded-bl-none bg-sun p-5 text-lg text-ink">
              You said <strong>“it was much faster”</strong>. How much? Give the load time
              before and after.
            </blockquote>
          </figure>
        </div>
      </section>

      <section id="data" className={`${container} py-20 sm:py-28`}>
        <h2 className={sectionTitle}>What happens to your data</h2>
        <dl className="mt-12 border-t-2 border-foreground">
          {dataFacts.map(({ thing, fate }) => (
            <div
              key={thing}
              className="grid grid-cols-1 gap-1 border-b-2 border-foreground py-6 md:grid-cols-2 md:items-baseline md:gap-8"
            >
              <dt className="text-2xl font-bold sm:text-3xl">{thing}</dt>
              <dd className="text-lg text-muted-foreground sm:text-xl">{fate}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6">
          <Link
            href="/privacy"
            className="font-bold text-primary underline decoration-2 underline-offset-4"
          >
            Read the privacy policy
          </Link>
        </p>
      </section>

      <section id="questions" className="bg-card">
        <div className={`${container} py-20 sm:py-28`}>
          <h2 className={sectionTitle}>Your turn to ask</h2>
          <div className="mt-10 grid gap-3">
            {questions.map(({ question, answer }) => (
              <details
                key={question}
                className="group rounded-2xl bg-muted open:bg-periwinkle open:text-ink"
              >
                <summary className="flex list-none items-center justify-between gap-4 rounded-2xl px-6 py-5 text-xl font-bold outline-none focus-visible:ring-4 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                  {question}
                  <span
                    aria-hidden
                    className="text-3xl leading-none transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-3xl px-6 pb-6 text-lg">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-blue text-white">
        <div className={`${container} py-20 sm:py-28`}>
          <h2 className="display max-w-5xl text-[clamp(2.75rem,8vw,7rem)]">
            So, tell me about yourself.
          </h2>
          <LinkButton
            href="/sign-in"
            size="xl"
            className="mt-10 bg-sun text-ink hover:bg-white"
          >
            Start an interview, free
          </LinkButton>
        </div>
      </section>
    </>
  );
}
