import { CheckIcon } from "lucide-react";
import { RewriteButton } from "@/components/rewrite-button";
import {
  ATS_CATEGORIES,
  type AtsCheck,
  type AtsResult,
  type Rewrite,
  type Severity,
} from "@/lib/ats";

const SEVERITIES: Record<Severity, { label: string; order: number; style: string }> = {
  high: { label: "High", order: 0, style: "bg-tomato text-ink" },
  medium: { label: "Medium", order: 1, style: "bg-sun text-ink" },
  low: { label: "Low", order: 2, style: "bg-muted" },
};

function Summary({
  result,
  fileName,
  jobTitle,
}: {
  result: AtsResult;
  fileName: string;
  jobTitle: string | null;
}) {
  return (
    <section className="grid grid-cols-1 gap-10 rounded-3xl bg-blue p-7 text-white sm:p-12 lg:grid-cols-2 lg:gap-16">
      <div className="min-w-0">
        <h1 className="text-xl font-bold break-words">
          {result.isGeneral ? "General resume check" : (jobTitle ?? "Match with the job")}
        </h1>
        <p className="mt-1 break-words">{fileName}</p>
        <p className="display mt-4 text-[clamp(6rem,16vw,12rem)]">
          {result.score}
          <span className="sr-only"> out of 100</span>
        </p>
        <p className="mt-4 max-w-md text-lg">
          Out of 100. This is an estimate: every company uses different software, so there
          is no universal ATS score.
        </p>
      </div>
      <dl className="space-y-4 self-center">
        {result.categories.map(({ key, score, max }) => (
          <div key={key} className="grid grid-cols-[1fr_auto] gap-y-1.5">
            <dt className="font-semibold">{ATS_CATEGORIES[key].label}</dt>
            <dd className="font-bold tabular-nums">
              {score} of {max}
            </dd>
            <dd aria-hidden className="col-span-2 h-2.5 rounded-r-sm bg-white/25">
              <div
                className="h-full rounded-r-sm bg-sun"
                style={{ width: `${(score / max) * 100}%` }}
              />
            </dd>
          </div>
        ))}
        {result.isGeneral && (
          <div>
            <dt className="sr-only">Keywords and skills</dt>
            <dd>
              Keywords were not checked, because there was no job description. The other
              parts are scaled up to 100.
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

function SkillList({ names }: { names: string[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {names.map((name) => (
        <li
          key={name}
          className="max-w-full rounded-lg bg-white px-3 py-1.5 font-semibold break-words"
        >
          {name}
        </li>
      ))}
    </ul>
  );
}

function Keywords({ matched, missing }: Pick<AtsResult, "matched" | "missing">) {
  const groups = [
    { title: "Missing, required", names: missing.filter((skill) => skill.required) },
    { title: "Missing, nice to have", names: missing.filter((skill) => !skill.required) },
  ];
  return (
    <section className="mt-5 rounded-3xl bg-sun p-7 text-ink sm:p-12">
      <h2 className="display text-3xl sm:text-4xl">
        {missing.length === 0
          ? "Every skill was found"
          : `${missing.length} ${missing.length === 1 ? "skill" : "skills"} not found`}
      </h2>
      {missing.length > 0 && (
        <p className="mt-4 max-w-prose text-lg">
          Add only the skills you really have. An interviewer will ask about every one of
          them, and a false skill is easy to notice.
        </p>
      )}
      <div className="mt-8 space-y-7">
        {groups.map(
          ({ title, names }) =>
            names.length > 0 && (
              <div key={title}>
                <h3 className="text-lg font-bold">{title}</h3>
                <SkillList names={names.map(({ name }) => name)} />
              </div>
            ),
        )}
        {matched.length > 0 && (
          <div>
            <h3 className="text-lg font-bold">Found in your resume</h3>
            <p className="mt-2 text-lg break-words">{matched.join(", ")}</p>
          </div>
        )}
      </div>
    </section>
  );
}

function FailedCheck({ check }: { check: AtsCheck }) {
  const { label, style } = SEVERITIES[check.severity];
  return (
    <li className="grid grid-cols-1 gap-4 border-t-2 border-foreground py-7 md:grid-cols-[7rem_minmax(0,1fr)]">
      <p>
        <span className={`rounded-lg px-3 py-1.5 text-sm font-bold ${style}`}>
          <span className="sr-only">Severity: </span>
          {label}
        </span>
      </p>
      <div className="min-w-0">
        <h3 className="text-xl font-bold">
          {check.title}
          <span className="ml-2 font-normal text-muted-foreground">
            {check.met >= 0.25 ? "partly met" : "not met"}
          </span>
        </h3>
        <p className="mt-2 max-w-prose text-lg">{check.fix}</p>
        {check.evidence.length > 0 && (
          <ul className="mt-4 space-y-2">
            {check.evidence.map((item, index) => (
              <li
                key={index}
                className="w-fit max-w-full rounded-2xl rounded-bl-none bg-muted px-4 py-2.5 break-words"
              >
                {item}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function Checks({ checks }: { checks: AtsCheck[] }) {
  const failed = checks
    .filter(({ met }) => met < 1)
    .sort((a, b) => SEVERITIES[a.severity].order - SEVERITIES[b.severity].order);
  const passed = checks.filter(({ met }) => met >= 1);
  return (
    <>
      {failed.length > 0 && (
        <section className="mt-16">
          <h2 className="display mb-8 text-4xl sm:text-5xl">What to fix</h2>
          <ul>
            {failed.map((check) => (
              <FailedCheck key={check.id} check={check} />
            ))}
          </ul>
        </section>
      )}
      {passed.length > 0 && (
        <section className="border-t-2 border-foreground pt-10">
          <h2 className="mb-5 text-2xl font-bold">Already fine</h2>
          <ul className="grid grid-cols-1 gap-3 text-lg sm:grid-cols-2">
            {passed.map(({ id, title }) => (
              <li key={id} className="flex gap-3">
                <CheckIcon className="mt-1 size-5 shrink-0" aria-hidden />
                {title}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Rewrites({ id, rewrites }: { id: string; rewrites: Rewrite[] | null }) {
  return (
    <section className="mt-12 rounded-3xl bg-periwinkle p-7 text-ink sm:p-12">
      <h2 className="display text-3xl sm:text-4xl">Stronger lines</h2>
      <p className="mt-4 mb-8 max-w-prose text-lg">
        Suggestions use only what your resume says. Fill in every [blank] with a true
        number or fact, or leave that part out.
      </p>
      {rewrites ? (
        <ul className="space-y-8">
          {rewrites.map(({ original, rewrite }) => (
            <li key={original} className="max-w-prose break-words">
              <p>Now: {original}</p>
              <p className="mt-2 text-xl font-bold">{rewrite}</p>
            </li>
          ))}
        </ul>
      ) : (
        <RewriteButton id={id} />
      )}
    </section>
  );
}

export function AtsResultView({
  id,
  result,
  rewrites,
  fileName,
  jobTitle,
}: {
  id: string;
  result: AtsResult;
  rewrites: Rewrite[] | null;
  fileName: string;
  jobTitle: string | null;
}) {
  return (
    <>
      <Summary result={result} fileName={fileName} jobTitle={jobTitle} />
      {!result.layoutChecked && (
        <p className="mt-5 rounded-2xl bg-muted p-6 text-lg">
          This resume was uploaded before we started checking columns, tables and text
          boxes, so they are not part of this score. Upload the file again to include
          them.
        </p>
      )}
      {!result.isGeneral && (
        <Keywords matched={result.matched} missing={result.missing} />
      )}
      <Checks checks={result.checks} />
      {result.weakLines.length > 0 && <Rewrites id={id} rewrites={rewrites} />}
    </>
  );
}
