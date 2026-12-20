CREATE SEQUENCE "public"."sync_version_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
ALTER TABLE "accounts" ALTER COLUMN "server_version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "accounts" ALTER COLUMN "server_version" SET DEFAULT nextval('sync_version_seq');--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "server_version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "categories" ALTER COLUMN "server_version" SET DEFAULT nextval('sync_version_seq');--> statement-breakpoint
ALTER TABLE "goals" ALTER COLUMN "server_version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "goals" ALTER COLUMN "server_version" SET DEFAULT nextval('sync_version_seq');--> statement-breakpoint
ALTER TABLE "income_sources" ALTER COLUMN "server_version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "income_sources" ALTER COLUMN "server_version" SET DEFAULT nextval('sync_version_seq');--> statement-breakpoint
ALTER TABLE "periods" ALTER COLUMN "server_version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "periods" ALTER COLUMN "server_version" SET DEFAULT nextval('sync_version_seq');--> statement-breakpoint
ALTER TABLE "recurring_items" ALTER COLUMN "server_version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "recurring_items" ALTER COLUMN "server_version" SET DEFAULT nextval('sync_version_seq');--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "server_version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "transactions" ALTER COLUMN "server_version" SET DEFAULT nextval('sync_version_seq');--> statement-breakpoint
ALTER TABLE "user_settings" ALTER COLUMN "server_version" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "user_settings" ALTER COLUMN "server_version" SET DEFAULT nextval('sync_version_seq');--> statement-breakpoint
SELECT setval(
	'sync_version_seq',
	GREATEST(
		(SELECT COALESCE(MAX("server_version"), 0) FROM "accounts"),
		(SELECT COALESCE(MAX("server_version"), 0) FROM "categories"),
		(SELECT COALESCE(MAX("server_version"), 0) FROM "goals"),
		(SELECT COALESCE(MAX("server_version"), 0) FROM "income_sources"),
		(SELECT COALESCE(MAX("server_version"), 0) FROM "periods"),
		(SELECT COALESCE(MAX("server_version"), 0) FROM "recurring_items"),
		(SELECT COALESCE(MAX("server_version"), 0) FROM "transactions"),
		(SELECT COALESCE(MAX("server_version"), 0) FROM "user_settings"),
		1
	),
	true
);--> statement-breakpoint
CREATE OR REPLACE FUNCTION bump_server_version() RETURNS trigger AS $$
BEGIN
	-- Preserve the caller's updated_at so last-write-wins compares client
	-- timestamps, not the server receive time. Only the cursor moves.
	NEW.server_version := nextval('sync_version_seq');
	RETURN NEW;
END;
$$ LANGUAGE plpgsql;