ALTER TABLE "product" ALTER COLUMN "description" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "product" ADD COLUMN "price_negotiable" boolean DEFAULT false NOT NULL;