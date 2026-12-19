import { Label } from "@/components/ui/label";
import { MAX_JOB_DESCRIPTION } from "@/lib/interview";

export const fieldStyle =
  "rounded-xl border-2 border-input bg-card px-4 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-base";

export type ResumeOption = { id: string; fileName: string; headline: string };

export function ResumeField({ resumes }: { resumes: ResumeOption[] }) {
  return (
    <div>
      <Label htmlFor="resumeId" className="mb-3 text-lg font-bold">
        Resume
      </Label>
      <select id="resumeId" name="resumeId" className={`${fieldStyle} h-13 w-full`}>
        {resumes.map(({ id, fileName, headline }) => (
          <option key={id} value={id} className="bg-card text-foreground">
            {headline ? `${fileName} (${headline})` : fileName}
          </option>
        ))}
      </select>
    </div>
  );
}

export function JobDescriptionField({
  note,
  hint,
  rows,
}: {
  note: string;
  hint: string;
  rows: number;
}) {
  return (
    <div>
      <Label htmlFor="jobDescription" className="mb-1 text-lg font-bold">
        Job description{" "}
        <span className="font-normal text-muted-foreground">({note})</span>
      </Label>
      <p id="job-hint" className="mb-3 text-muted-foreground">
        {hint}
      </p>
      <textarea
        id="jobDescription"
        name="jobDescription"
        rows={rows}
        maxLength={MAX_JOB_DESCRIPTION}
        aria-describedby="job-hint"
        className={`${fieldStyle} block w-full py-3`}
      />
    </div>
  );
}

type Choice = { value: string; label: string; hint?: string };

export function Choices({
  legend,
  name,
  choices,
  defaultValue,
  onChange,
  columns = "sm:auto-cols-fr sm:grid-flow-col",
}: {
  legend: string;
  name: string;
  choices: Choice[];
  defaultValue: string;
  onChange?: (value: string) => void;
  columns?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-3 text-lg font-bold">{legend}</legend>
      <div className={`grid gap-3 ${columns}`}>
        {choices.map((choice) => (
          <label
            key={choice.value}
            className="cursor-pointer rounded-2xl border-2 border-input bg-card p-4 transition-colors hover:border-foreground has-checked:border-ink has-checked:bg-sun has-checked:text-ink has-focus-visible:ring-4 has-focus-visible:ring-ring"
          >
            <input
              type="radio"
              name={name}
              value={choice.value}
              defaultChecked={choice.value === defaultValue}
              onChange={() => onChange?.(choice.value)}
              className="sr-only"
            />
            <span className="block text-lg font-bold">{choice.label}</span>
            {choice.hint && <span className="mt-1 block text-sm">{choice.hint}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const toChoices = (
  record: Record<string, { label: string; hint: string }>,
): Choice[] =>
  Object.entries(record).map(([value, { label, hint }]) => ({ value, label, hint }));
