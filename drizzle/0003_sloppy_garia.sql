CREATE TYPE "public"."refund_request_status" AS ENUM('en_attente', 'approuve', 'rejete', 'rembourse');--> statement-breakpoint
CREATE TABLE "category" (
	"slug" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Catégories préexistantes (jusqu'ici codées en dur dans catalog/categories.ts) :
-- insérées avant la contrainte de clé étrangère sur product.category, sinon
-- l'ALTER TABLE plus bas échoue sur les produits déjà en base.
INSERT INTO "category" ("slug", "label", "position") VALUES
	('mode', 'Mode', 0),
	('telephonie', 'Téléphonie', 1),
	('electronique', 'Électronique', 2),
	('maison-jardin', 'Maison & Jardin', 3),
	('beaute-sante', 'Beauté & Santé', 4),
	('alimentation', 'Alimentation', 5);
--> statement-breakpoint
CREATE TABLE "rate_limit_hit" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "rate_limit_hit_key_window_start_pk" PRIMARY KEY("key","window_start")
);
--> statement-breakpoint
CREATE TABLE "refund_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"requested_by" text NOT NULL,
	"reason" text NOT NULL,
	"status" "refund_request_status" DEFAULT 'en_attente' NOT NULL,
	"handled_by" text,
	"handled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "refund_request" ADD CONSTRAINT "refund_request_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refund_request" ADD CONSTRAINT "refund_request_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refund_request" ADD CONSTRAINT "refund_request_handled_by_user_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "refund_request_order_idx" ON "refund_request" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "refund_request_status_idx" ON "refund_request" USING btree ("status");--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_category_category_slug_fk" FOREIGN KEY ("category") REFERENCES "public"."category"("slug") ON DELETE restrict ON UPDATE no action;