"use client";

import { Trash2Icon } from "lucide-react";
import { useTransition } from "react";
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

type DeleteButtonProps = {
  title: string;
  description: string;
  /** A server action that deletes the item and redirects. */
  action: () => Promise<void>;
};

export function DeleteButton({ title, description, action }: DeleteButtonProps) {
  const [pending, startTransition] = useTransition();

  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" size="lg" />}>
        <Trash2Icon aria-hidden />
        Delete
      </AlertDialogTrigger>
      <AlertDialogContent className="rounded-3xl p-7 sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="display text-3xl">{title}</AlertDialogTitle>
          <AlertDialogDescription className="mt-2 text-base break-words">
            {description}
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
            onClick={() => startTransition(() => action())}
          >
            {pending ? "Deleting…" : "Delete"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
