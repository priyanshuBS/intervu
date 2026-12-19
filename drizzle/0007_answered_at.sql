ALTER TABLE "conversation_turns" ADD COLUMN "answered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "interview_turns" ADD COLUMN "answered_at" timestamp with time zone;--> statement-breakpoint
-- Earlier answers count for the practice streak: a question is answered soon after it is asked.
UPDATE "conversation_turns" SET "answered_at" = "created_at" WHERE "reply" IS NOT NULL;--> statement-breakpoint
UPDATE "interview_turns" SET "answered_at" = "created_at" WHERE "answer" IS NOT NULL;
