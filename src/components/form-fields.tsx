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
