type LegalPageProps = {
  title: string;
  updated: string;
  sections: { title: string; paragraphs: string[] }[];
};

export function LegalPage({ title, updated, sections }: LegalPageProps) {
  return (
    <article className="mx-auto w-full max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
      <h1 className="display text-5xl sm:text-6xl">{title}</h1>
      <p className="mt-3 text-muted-foreground">Last updated {updated}</p>
      {sections.map((section) => (
        <section key={section.title} className="mt-10">
          <h2 className="text-xl font-semibold">{section.title}</h2>
          <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground">
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}
    </article>
  );
}
