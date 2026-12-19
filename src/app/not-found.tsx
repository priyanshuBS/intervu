import { LinkButton } from "@/components/link-button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col items-start justify-center px-5 py-16">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="mt-2 text-muted-foreground">
        The link may be wrong, or the item may have been deleted.
      </p>
      <LinkButton href="/" size="lg" className="mt-6">
        Go home
      </LinkButton>
    </main>
  );
}
