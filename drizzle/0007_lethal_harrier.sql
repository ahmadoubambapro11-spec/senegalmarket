CREATE TYPE "public"."sms_notification_status" AS ENUM('en_attente', 'envoye', 'livre', 'echoue');--> statement-breakpoint
CREATE TYPE "public"."sms_notification_type" AS ENUM('commande_confirmee', 'commande_expediee', 'commande_livree');--> statement-breakpoint
CREATE TABLE "sms_notification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"type" "sms_notification_type" NOT NULL,
	"phone" text NOT NULL,
	"message" text NOT NULL,
	"status" "sms_notification_status" DEFAULT 'en_attente' NOT NULL,
	"provider_message_id" text,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sms_notification" ADD CONSTRAINT "sms_notification_order_id_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."order"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "sms_notification_order_type_idx" ON "sms_notification" USING btree ("order_id","type");--> statement-breakpoint
CREATE INDEX "sms_notification_provider_msg_idx" ON "sms_notification" USING btree ("provider_message_id");--> statement-breakpoint
CREATE INDEX "sms_notification_status_idx" ON "sms_notification" USING btree ("status");