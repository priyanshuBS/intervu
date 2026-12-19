"use client";

import { Trash2Icon } from "lucide-react";
import { useTransition } from "react";
import { deleteResumeAction } from "@/app/(app)/resumes/actions";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export function DeleteResumeButton({ id, fileName }: { id: string; fileName: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" size="lg" />}>
        <Trash2Icon aria-hidden />
        Delete
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-3xl p-7 sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="display text-3xl">
            Delete this resume?
          </AlertDialogTitle>
          <AlertDialogDescription className="mt-2 text-base break-words">
            {fileName} and its profile will be removed for good.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="m-0 mt-4 border-0 bg-transparent p-0">
          <AlertDialogCancel size="xl" disabled={pending}>
            Keep it
          </AlertDialogCancel>
          <Button
            size="xl"
            className="bg-tomato text-ink hover:bg-tomato/85"
            disabled={pending}
            onClick={() => startTransition(() => deleteResumeAction(id))}
          >
            {pending ? "Deleting…" : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
