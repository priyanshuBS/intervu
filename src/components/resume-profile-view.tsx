import type { ResumeProfile } from "@/lib/resume";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4 border-t-2 border-foreground py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)] md:gap-10">
      <h2 className="text-2xl font-bold">{title}</h2>
      <div className="min-w-0 space-y-7">{children}</div>
    </section>
  );
}

const joined = (...parts: string[]) => parts.filter(Boolean).join(", ");

/** Shows only the sections that the resume has. */
export function ResumeProfileView({ profile }: { profile: ResumeProfile }) {
  return (
    <div>
      {profile.skills.length > 0 && (
        <Section title="Skills">
          <ul className="flex flex-wrap gap-2">
            {profile.skills.map((skill) => (
              <li
                key={skill}
                className="rounded-lg bg-periwinkle px-3 py-1.5 font-semibold text-ink"
              >
                {skill}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {profile.experience.length > 0 && (
        <Section title="Experience">
          {profile.experience.map((job, index) => (
            <div key={index}>
              <h3 className="text-lg font-bold">{joined(job.title, job.company)}</h3>
              <p className="text-muted-foreground">{job.period}</p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5">
                {job.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}
      {profile.projects.length > 0 && (
        <Section title="Projects">
          {profile.projects.map((project, index) => (
            <div key={index}>
              <h3 className="text-lg font-bold">{project.name}</h3>
              <p className="mt-1">{project.summary}</p>
              <p className="mt-1 text-muted-foreground">{project.skills.join(", ")}</p>
            </div>
          ))}
        </Section>
      )}
      {profile.education.length > 0 && (
        <Section title="Education">
          {profile.education.map((item, index) => (
            <div key={index}>
              <h3 className="text-lg font-bold">
                {item.qualification || item.institution}
              </h3>
              <p className="text-muted-foreground">
                {joined(item.qualification ? item.institution : "", item.period)}
              </p>
            </div>
          ))}
        </Section>
      )}
      {profile.certifications.length > 0 && (
        <Section title="Certifications">
          <ul className="list-disc space-y-1.5 pl-5">
            {profile.certifications.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
