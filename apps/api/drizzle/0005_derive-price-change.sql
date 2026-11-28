CREATE INDEX "product_price_change_org_created_idx" ON "product_price_change" USING btree ("org_id","created_at");--> statement-breakpoint
ALTER TABLE "org_product" DROP COLUMN "change_pct";