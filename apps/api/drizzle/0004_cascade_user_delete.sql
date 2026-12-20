ALTER TABLE "recurring_items" DROP CONSTRAINT "recurring_items_account_id_accounts_id_fk";
--> statement-breakpoint
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_account_id_accounts_id_fk";
--> statement-breakpoint
ALTER TABLE "recurring_items" ADD CONSTRAINT "recurring_items_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE OR REPLACE FUNCTION "delete_user_verification_rows"() RETURNS trigger AS $$
BEGIN
	DELETE FROM "verification" WHERE "identifier" = OLD."email";
	RETURN OLD;
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
DROP TRIGGER IF EXISTS "user_delete_verification_rows" ON "user";--> statement-breakpoint
CREATE TRIGGER "user_delete_verification_rows"
AFTER DELETE ON "user"
FOR EACH ROW EXECUTE FUNCTION "delete_user_verification_rows"();