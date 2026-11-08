CREATE TYPE "public"."alert_level" AS ENUM('warn', 'crit');--> statement-breakpoint
CREATE TYPE "public"."delivery_status" AS ENUM('ok', 'late', 'pending', 'sent');--> statement-breakpoint
CREATE TYPE "public"."ingredient_status" AS ENUM('ok', 'low', 'crit', 'exp');--> statement-breakpoint
CREATE TABLE "org_product" (
	"org_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"unit_price" numeric(10, 4) NOT NULL,
	"change_pct" numeric(6, 2) DEFAULT 0 NOT NULL,
	"item_position" integer,
	"ingredient_position" integer,
	"used_in" text[] DEFAULT '{}' NOT NULL,
	"ingredient_status" "ingredient_status",
	CONSTRAINT "org_product_org_id_product_id_pk" PRIMARY KEY("org_id","product_id")
);
--> statement-breakpoint
CREATE TABLE "org_supplier" (
	"org_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"contact" text DEFAULT '' NOT NULL,
	"payment_terms" text DEFAULT '' NOT NULL,
	"delivery_days" text DEFAULT '' NOT NULL,
	"since" text DEFAULT '' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"spend_30d" numeric(12, 2) DEFAULT 0 NOT NULL,
	"on_time_pct" integer DEFAULT 100 NOT NULL,
	"alert_level" "alert_level",
	"alert_text" text,
	"alert_links_to_impact" boolean,
	CONSTRAINT "org_supplier_org_id_supplier_id_pk" PRIMARY KEY("org_id","supplier_id")
);
--> statement-breakpoint
CREATE TABLE "supplier_delivery" (
	"org_id" uuid NOT NULL,
	"supplier_id" uuid NOT NULL,
	"ref" text NOT NULL,
	"date" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"status" "delivery_status" NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "supplier_delivery_org_id_ref_pk" PRIMARY KEY("org_id","ref")
);
--> statement-breakpoint
CREATE TABLE "supplier_product" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"supplier_id" uuid NOT NULL,
	"name" text NOT NULL,
	"unit" text NOT NULL,
	CONSTRAINT "supplier_product_supplier_id_name_unique" UNIQUE("supplier_id","name")
);
--> statement-breakpoint
CREATE TABLE "supplier" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"account_org_id" uuid,
	"created_by_org_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "supplier_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "org_product" ADD CONSTRAINT "org_product_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_product" ADD CONSTRAINT "org_product_product_id_supplier_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."supplier_product"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_product" ADD CONSTRAINT "org_product_org_id_supplier_id_org_supplier_org_id_supplier_id_fk" FOREIGN KEY ("org_id","supplier_id") REFERENCES "public"."org_supplier"("org_id","supplier_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_supplier" ADD CONSTRAINT "org_supplier_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_supplier" ADD CONSTRAINT "org_supplier_supplier_id_supplier_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."supplier"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_delivery" ADD CONSTRAINT "supplier_delivery_org_id_supplier_id_org_supplier_org_id_supplier_id_fk" FOREIGN KEY ("org_id","supplier_id") REFERENCES "public"."org_supplier"("org_id","supplier_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier_product" ADD CONSTRAINT "supplier_product_supplier_id_supplier_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."supplier"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier" ADD CONSTRAINT "supplier_account_org_id_organization_id_fk" FOREIGN KEY ("account_org_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "supplier" ADD CONSTRAINT "supplier_created_by_org_id_organization_id_fk" FOREIGN KEY ("created_by_org_id") REFERENCES "public"."organization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "supplier_delivery_supplier_idx" ON "supplier_delivery" USING btree ("supplier_id");