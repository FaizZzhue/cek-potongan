ALTER TABLE "uploads" ADD COLUMN "job_id" text;
--> statement-breakpoint
ALTER TABLE "audit_runs" ADD COLUMN "job_id" text;
