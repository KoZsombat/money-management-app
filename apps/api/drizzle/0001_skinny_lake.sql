CREATE TYPE "public"."account_type" AS ENUM('cash', 'bank', 'card', 'credit', 'savings', 'investment', 'other');--> statement-breakpoint
CREATE TYPE "public"."cadence" AS ENUM('weekly', 'biweekly', 'monthly', 'quarterly', 'semiannual', 'yearly', 'irregular');--> statement-breakpoint
CREATE TYPE "public"."category_kind" AS ENUM('expense', 'income');--> statement-breakpoint
CREATE TYPE "public"."goal_status" AS ENUM('active', 'achieved', 'archived');--> statement-breakpoint
CREATE TYPE "public"."recurring_kind" AS ENUM('expense', 'income');--> statement-breakpoint
CREATE TYPE "public"."tx_source" AS ENUM('manual', 'csv', 'bank');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigserial NOT NULL,
	"name" text NOT NULL,
	"type" "account_type" DEFAULT 'bank' NOT NULL,
	"currency" text DEFAULT 'HUF' NOT NULL,
	"opening_balance_minor" integer DEFAULT 0 NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigserial NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"kind" "category_kind" DEFAULT 'expense' NOT NULL,
	"icon" text,
	"color" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigserial NOT NULL,
	"name" text NOT NULL,
	"target_amount_minor" integer NOT NULL,
	"current_amount_minor" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'HUF' NOT NULL,
	"target_date" date,
	"status" "goal_status" DEFAULT 'active' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "income_sources" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigserial NOT NULL,
	"name" text NOT NULL,
	"amount_minor" integer DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'HUF' NOT NULL,
	"cadence" "cadence" DEFAULT 'monthly' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "periods" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigserial NOT NULL,
	"label" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"is_closed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recurring_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigserial NOT NULL,
	"name" text NOT NULL,
	"kind" "recurring_kind" DEFAULT 'expense' NOT NULL,
	"account_id" uuid NOT NULL,
	"category_key" text NOT NULL,
	"amount_minor" integer NOT NULL,
	"currency" text DEFAULT 'HUF' NOT NULL,
	"cadence" "cadence" DEFAULT 'monthly' NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	"next_due_on" date NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigserial NOT NULL,
	"account_id" uuid NOT NULL,
	"category_key" text NOT NULL,
	"amount_minor" integer NOT NULL,
	"currency" text DEFAULT 'HUF' NOT NULL,
	"occurred_on" date NOT NULL,
	"merchant" text,
	"note" text,
	"source" "tx_source" DEFAULT 'manual' NOT NULL,
	"import_hash" text
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_version" bigserial NOT NULL,
	"currency" text DEFAULT 'HUF' NOT NULL,
	"locale" text DEFAULT 'en' NOT NULL,
	"timezone" text DEFAULT 'Europe/Budapest' NOT NULL,
	"week_starts_on" integer DEFAULT 1 NOT NULL,
	"month_starts_on" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "income_sources" ADD CONSTRAINT "income_sources_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "periods" ADD CONSTRAINT "periods_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_items" ADD CONSTRAINT "recurring_items_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_items" ADD CONSTRAINT "recurring_items_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_user_version_idx" ON "accounts" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_user_key_uq" ON "categories" USING btree ("user_id","key");--> statement-breakpoint
CREATE INDEX "categories_user_version_idx" ON "categories" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "goals_user_version_idx" ON "goals" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "income_sources_user_version_idx" ON "income_sources" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE UNIQUE INDEX "periods_user_start_uq" ON "periods" USING btree ("user_id","starts_on");--> statement-breakpoint
CREATE INDEX "periods_user_version_idx" ON "periods" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "recurring_items_user_version_idx" ON "recurring_items" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "recurring_items_user_due_idx" ON "recurring_items" USING btree ("user_id","next_due_on");--> statement-breakpoint
CREATE INDEX "tx_user_version_idx" ON "transactions" USING btree ("user_id","server_version");--> statement-breakpoint
CREATE INDEX "tx_user_date_idx" ON "transactions" USING btree ("user_id","occurred_on");--> statement-breakpoint
CREATE INDEX "tx_user_account_idx" ON "transactions" USING btree ("user_id","account_id","occurred_on");--> statement-breakpoint
CREATE UNIQUE INDEX "tx_user_import_hash_uq" ON "transactions" USING btree ("user_id","import_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "user_settings_user_uq" ON "user_settings" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_settings_user_version_idx" ON "user_settings" USING btree ("user_id","server_version");