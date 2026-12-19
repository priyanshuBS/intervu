function Mark({ note, children }: { note: number; children: React.ReactNode }) {
  return (
    <mark className="rounded-sm bg-marker px-0.5 text-marker-foreground">
      {children}
      <sup className="ml-0.5 font-semibold">{note}</sup>
    </mark>
  );
}

const notes = [
  "Filler words. Pause instead: silence sounds more confident.",
  "“We” hides your part. Say what you did yourself.",
  "No number. How much faster, and how did you measure it?",
];

/** A worked example of the kind of feedback the coach gives. */
export function AnnotatedAnswer() {
  return (
    <figure className="rounded-2xl border bg-card p-6 sm:p-8">
      <figcaption className="text-sm text-muted-foreground">
        Example: one answer, marked up
      </figcaption>
      <p className="mt-4 font-heading text-lg font-semibold">
        “Tell me about a project you are proud of.”
      </p>
      <p className="mt-4 text-lg leading-loose">
        <Mark note={1}>So, um, basically</Mark> there was this reporting page that took
        ages to load, and <Mark note={2}>we fixed the queries</Mark>. After that it was{" "}
        <Mark note={3}>much faster</Mark> and people were happy.
      </p>
      <ol className="mt-6 space-y-3 border-t pt-5 text-sm">
        {notes.map((note, index) => (
          <li key={note} className="flex gap-3">
            <span className="w-3 shrink-0 font-semibold text-primary">{index + 1}</span>
            <span>{note}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
