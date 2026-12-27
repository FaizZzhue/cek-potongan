CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"action" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"order_line_id" uuid NOT NULL,
	"check_type" text NOT NULL,
	"fee_line_id" uuid,
	"rule_id" uuid,
	"actual" bigint,
	"expected" bigint,
	"diff" bigint,
	"status" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	CONSTRAINT "audit_results_run_order_check_uq" UNIQUE("run_id","order_line_id","check_type"),
	CONSTRAINT "audit_results_status_check" CHECK ("audit_results"."status" IN ('sesuai', 'selisih', 'tidak_dapat_dipastikan')),
	CONSTRAINT "audit_results_check_type_nonempty_check" CHECK (length(trim("audit_results"."check_type")) > 0)
);
--> statement-breakpoint
CREATE TABLE "audit_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"upload_id" uuid NOT NULL,
	"config_snapshot" jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text NOT NULL,
	CONSTRAINT "audit_runs_status_check" CHECK ("audit_runs"."status" IN ('queued', 'running', 'completed', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "column_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"format" text NOT NULL,
	"mapping" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "column_mappings_shop_format_uq" UNIQUE("shop_id","format")
);
--> statement-breakpoint
CREATE TABLE "discount_skus" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"sku" text NOT NULL,
	"active_from" date NOT NULL,
	CONSTRAINT "discount_skus_shop_sku_active_uq" UNIQUE("shop_id","sku","active_from")
);
--> statement-breakpoint
CREATE TABLE "fee_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_line_id" uuid NOT NULL,
	"fee_type" text NOT NULL,
	"amount" bigint,
	"is_unknown_column" boolean DEFAULT false NOT NULL,
	CONSTRAINT "fee_lines_amount_or_unknown_check" CHECK ("fee_lines"."amount" IS NOT NULL OR "fee_lines"."is_unknown_column")
);
--> statement-breakpoint
CREATE TABLE "fee_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform" text NOT NULL,
	"fee_type" text NOT NULL,
	"category" text NOT NULL,
	"rate" numeric(7, 4),
	"fixed_amount" bigint,
	"valid_from" date NOT NULL,
	"valid_to" date,
	"version" integer NOT NULL,
	"source_url" text NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fee_rules_platform_fee_cat_ver_uq" UNIQUE("platform","fee_type","category","version")
);
--> statement-breakpoint
CREATE TABLE "order_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"upload_id" uuid NOT NULL,
	"order_no" text NOT NULL,
	"sku" text,
	"quantity" integer,
	"order_date" date NOT NULL,
	"release_date" date,
	"product_price" bigint NOT NULL,
	"refund_amount" bigint DEFAULT 0 NOT NULL,
	"total_income" bigint NOT NULL,
	"is_duplicate" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shops" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"platform" text NOT NULL,
	"category" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "uploads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"file_hash" text NOT NULL,
	"status" text NOT NULL,
	"unknown_fee_columns" text[] DEFAULT '{}'::text[] NOT NULL,
	"duplicate_order_numbers" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uploads_shop_file_hash_uq" UNIQUE("shop_id","file_hash"),
	CONSTRAINT "uploads_status_check" CHECK ("uploads"."status" IN ('uploaded', 'needs_mapping', 'parsed', 'failed'))
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'seller' NOT NULL,
	"email_verified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_role_check" CHECK ("users"."role" IN ('seller', 'admin'))
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_results" ADD CONSTRAINT "audit_results_run_id_audit_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."audit_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_results" ADD CONSTRAINT "audit_results_order_line_id_order_lines_id_fk" FOREIGN KEY ("order_line_id") REFERENCES "public"."order_lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_results" ADD CONSTRAINT "audit_results_fee_line_id_fee_lines_id_fk" FOREIGN KEY ("fee_line_id") REFERENCES "public"."fee_lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_results" ADD CONSTRAINT "audit_results_rule_id_fee_rules_id_fk" FOREIGN KEY ("rule_id") REFERENCES "public"."fee_rules"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_runs" ADD CONSTRAINT "audit_runs_upload_id_uploads_id_fk" FOREIGN KEY ("upload_id") REFERENCES "public"."uploads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "column_mappings" ADD CONSTRAINT "column_mappings_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discount_skus" ADD CONSTRAINT "discount_skus_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fee_lines" ADD CONSTRAINT "fee_lines_order_line_id_order_lines_id_fk" FOREIGN KEY ("order_line_id") REFERENCES "public"."order_lines"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_upload_id_uploads_id_fk" FOREIGN KEY ("upload_id") REFERENCES "public"."uploads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shops" ADD CONSTRAINT "shops_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uploads" ADD CONSTRAINT "uploads_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "audit_results_run_status_idx" ON "audit_results" USING btree ("run_id","status");--> statement-breakpoint
CREATE INDEX "audit_results_order_line_id_idx" ON "audit_results" USING btree ("order_line_id");--> statement-breakpoint
CREATE INDEX "audit_results_fee_line_id_idx" ON "audit_results" USING btree ("fee_line_id");--> statement-breakpoint
CREATE INDEX "audit_results_rule_id_idx" ON "audit_results" USING btree ("rule_id");--> statement-breakpoint
CREATE INDEX "audit_runs_upload_id_idx" ON "audit_runs" USING btree ("upload_id");--> statement-breakpoint
CREATE INDEX "column_mappings_shop_id_idx" ON "column_mappings" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "discount_skus_shop_id_idx" ON "discount_skus" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "fee_lines_order_line_id_idx" ON "fee_lines" USING btree ("order_line_id");--> statement-breakpoint
CREATE INDEX "fee_rules_lookup_idx" ON "fee_rules" USING btree ("platform","fee_type","category","valid_from");--> statement-breakpoint
CREATE INDEX "order_lines_upload_order_idx" ON "order_lines" USING btree ("upload_id","order_no");--> statement-breakpoint
CREATE INDEX "shops_user_id_idx" ON "shops" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "uploads_shop_id_idx" ON "uploads" USING btree ("shop_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_uidx" ON "users" USING btree (lower("email"));