CREATE TYPE "public"."invoice_status" AS ENUM('pending', 'paid', 'failed');--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "customer_id" text NOT NULL DEFAULT '';--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "amount" integer NOT NULL DEFAULT 0;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "status" "invoice_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ALTER COLUMN "customer_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "invoices" ALTER COLUMN "amount" DROP DEFAULT;
