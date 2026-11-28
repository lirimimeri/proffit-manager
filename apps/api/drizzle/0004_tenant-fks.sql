-- Hand-ordered: the unique constraints must exist before the composite FKs that reference them.
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_tenant_uq" UNIQUE("id","org_id","supplier_id");
--> statement-breakpoint
ALTER TABLE "supplier_product" ADD CONSTRAINT "supplier_product_id_supplier_uq" UNIQUE("id","supplier_id");
--> statement-breakpoint
ALTER TABLE "org_product" DROP CONSTRAINT "org_product_product_id_supplier_product_id_fk";
--> statement-breakpoint
ALTER TABLE "product_price_change" DROP CONSTRAINT "product_price_change_product_id_supplier_product_id_fk";
--> statement-breakpoint
ALTER TABLE "product_price_change" DROP CONSTRAINT "product_price_change_order_id_purchase_order_id_fk";
--> statement-breakpoint
ALTER TABLE "purchase_order_line" DROP CONSTRAINT "purchase_order_line_order_id_purchase_order_id_fk";
--> statement-breakpoint
ALTER TABLE "supplier_delivery" DROP CONSTRAINT "supplier_delivery_purchase_order_id_purchase_order_id_fk";
--> statement-breakpoint
ALTER TABLE "org_product" ADD CONSTRAINT "org_product_supplier_product_fk" FOREIGN KEY ("product_id","supplier_id") REFERENCES "public"."supplier_product"("id","supplier_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product_price_change" ADD CONSTRAINT "product_price_change_supplier_product_fk" FOREIGN KEY ("product_id","supplier_id") REFERENCES "public"."supplier_product"("id","supplier_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "product_price_change" ADD CONSTRAINT "product_price_change_order_fk" FOREIGN KEY ("order_id","org_id","supplier_id") REFERENCES "public"."purchase_order"("id","org_id","supplier_id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "purchase_order_line" ADD CONSTRAINT "purchase_order_line_order_fk" FOREIGN KEY ("order_id","org_id","supplier_id") REFERENCES "public"."purchase_order"("id","org_id","supplier_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "supplier_delivery" ADD CONSTRAINT "supplier_delivery_order_fk" FOREIGN KEY ("purchase_order_id","org_id","supplier_id") REFERENCES "public"."purchase_order"("id","org_id","supplier_id") ON DELETE no action ON UPDATE no action;
