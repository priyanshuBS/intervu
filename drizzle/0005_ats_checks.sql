CREATE TABLE "ats_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"resume_id" uuid,
	"file_name" text NOT NULL,
	"job_title" text,
	"score" integer NOT NULL,
	"result" jsonb NOT NULL,
	"rewrites" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_requirements" (
	"hash" text PRIMARY KEY NOT NULL,
	"requirements" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "resumes" ADD COLUMN "layout" jsonb;--> statement-breakpoint
ALTER TABLE "ats_checks" ADD CONSTRAINT "ats_checks_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ats_checks" ADD CONSTRAINT "ats_checks_resume_id_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "public"."resumes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ats_checks_user_id_created_at_idx" ON "ats_checks" USING btree ("user_id","created_at");