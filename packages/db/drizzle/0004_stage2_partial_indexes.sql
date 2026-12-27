ALTER TABLE "uploads" ADD COLUMN "file_name" text;
--> statement-breakpoint
ALTER TABLE "uploads" DROP CONSTRAINT IF EXISTS "uploads_shop_file_hash_uq";
--> statement-breakpoint
CREATE UNIQUE INDEX "uploads_shop_file_hash_active_uidx" ON "uploads" USING btree ("shop_id","file_hash") WHERE "status" <> 'failed';
--> statement-breakpoint
CREATE UNIQUE INDEX "audit_runs_active_per_upload_uidx" ON "audit_runs" USING btree ("upload_id") WHERE "status" IN ('queued', 'running');
