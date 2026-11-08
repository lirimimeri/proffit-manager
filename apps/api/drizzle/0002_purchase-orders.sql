CREATE TYPE "public"."po_status" AS ENUM('sent', 'today', 'ok', 'short');--> statement-breakpoint
CREATE TABLE "product_price_change" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"order_id" uuid,
	"old_price" numeric(10, 4) NOT NULL,
	"new_price" numeric(10, 4) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_order_counter" (
	"org_id" uuid PRIMARY KEY NOT NULL,
	"next" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchase_order_line" (
	"order_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"org_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"product_id" uuid,
	"name" text NOT NULL,
	"unit" text NOT NULL,
	"ordered_qty" numeric(12, 3) NOT NULL,
	"unit_price" numeric(10, 4) NOT NULL,
	"received_qty" numeric(12, 3),
	"invoice_price" numeric(10, 4),
	"damaged" boolean DEFAULT false NOT NULL,
	CONSTRAINT "purchase_order_line_order_id_position_pk" PRIMARY KEY("order_id","position")
);
--> statement-breakpoint
CREATE TABLE "purchase_order" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"ref" text NOT NULL,
	"date" text NOT NULL,
	"status" "po_status" NOT NULL,
	"note" text,
	"created_by" uuid,
	"received_by" uuid,
	"received_at" timestamp with time zone,
	"invoice_photo" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "purchase_order_org_id_ref_unique" UNIQUE("org_id","ref")
);
--> statement-breakpoint
ALTER TABLE "supplier_delivery" ADD COLUMN "purchase_order_id" uuid;--> statement-breakpoint
ALTER TABLE "product_price_change" ADD CONSTRAINT "product_price_change_product_id_supplier_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."supplier_product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_price_change" ADD CONSTRAINT "product_price_change_order_id_purchase_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchase_order"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_price_change" ADD CONSTRAINT "product_price_change_org_id_product_id_org_product_org_id_product_id_fk" FOREIGN KEY ("org_id","product_id") REFERENCES "public"."org_product"("org_id","product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_counter" ADD CONSTRAINT "purchase_order_counter_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_line" ADD CONSTRAINT "purchase_order_line_order_id_purchase_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."purchase_order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order_line" ADD CONSTRAINT "purchase_order_line_product_id_supplier_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."supplier_product"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_created_by_app_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_received_by_app_user_id_fk" FOREIGN KEY ("received_by") REFERENCES "public"."app_user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_order" ADD CONSTRAINT "purchase_order_org_id_supplier_id_org_supplier_org_id_supplier_id_fk" FOREIGN KEY ("org_id","supplier_id") REFERENCES "public"."org_supplier"("org_id","supplier_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "product_price_change_supplier_idx" ON "product_price_change" USING btree ("supplier_id");--> statement-breakpoint
CREATE INDEX "purchase_order_line_org_idx" ON "purchase_order_line" USING btree ("org_id");--> statement-breakpoint
CREATE INDEX "purchase_order_supplier_idx" ON "purchase_order" USING btree ("supplier_id");--> statement-breakpoint
ALTER TABLE "supplier_delivery" ADD CONSTRAINT "supplier_delivery_purchase_order_id_purchase_order_id_fk" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_order"("id") ON DELETE set null ON UPDATE no action;