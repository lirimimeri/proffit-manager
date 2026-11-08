ALTER TABLE "app_user" ADD COLUMN "superadmin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "app_user" ADD COLUMN "last_login_at" timestamp with time zone;