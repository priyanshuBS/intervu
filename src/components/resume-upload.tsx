"use client";

import { FileUpIcon, LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { z } from "zod";
import { MAX_RESUME_BYTES } from "@/lib/resume";
import { cn } from "@/lib/utils";

const responseSchema = z.union([
  z.object({ id: z.uuid() }),
  z.object({ error: z.string().min(1) }),
]);

async function upload(file: File): Promise<z.infer<typeof responseSchema>> {
  if (file.size > MAX_RESUME_BYTES) {
    return { error: "This file is larger than 4 MB. Upload a smaller one." };
  }
  const body = new FormData();
  body.set("file", file);
  try {
    const response = await fetch("/api/resumes", { method: "POST", body });
    const result = responseSchema.safeParse(await response.json().catch(() => null));
    return result.success
      ? result.data
      : { error: "The upload did not work. Please try again." };
  } catch {
    return { error: "Could not reach the server. Check your connection and try again." };
  }
}

export function ResumeUpload() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file || pending) return;
    setPending(true);
    setError(null);
    const result = await upload(file);
    if ("id" in result) {
      // Stay in the pending state while the resume page loads.
      router.push(`/resumes/${result.id}`);
      router.refresh();
      return;
    }
    setError(result.error);
    setPending(false);
    // Lets the same file be chosen again after it has been fixed.
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void onFile(event.dataTransfer.files[0]);
        }}
        className={cn(
          "flex min-h-64 flex-col items-center justify-center gap-4 rounded-3xl border-3 border-dashed border-ink bg-sun p-8 text-center text-ink transition-colors has-focus-visible:ring-4 has-focus-visible:ring-ring",
          dragging && "bg-white",
          pending ? "cursor-progress" : "cursor-pointer hover:bg-white",
        )}
      >
        <input
          ref={input}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          disabled={pending}
          onChange={(event) => void onFile(event.target.files?.[0])}
        />
        {pending ? (
          <LoaderCircleIcon className="size-10 animate-spin" aria-hidden />
        ) : (
          <FileUpIcon className="size-10" aria-hidden />
        )}
        <span role="status" className="display text-3xl sm:text-4xl">
          {pending ? "Reading it…" : "Drop your resume here"}
        </span>
        <span className="text-lg">
          {pending
            ? "This takes a few seconds."
            : "Or click to choose a file. PDF or DOCX, up to 4 MB."}
        </span>
      </label>
      <p role="alert" className="mt-4 font-semibold text-destructive empty:hidden">
        {error}
      </p>
    </div>
  );
}
