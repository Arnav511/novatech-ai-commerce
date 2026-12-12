CREATE TABLE "cart" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guest_id" uuid NOT NULL,
	"revision" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cart_guest_id_unique" UNIQUE("guest_id"),
	CONSTRAINT "cart_revision" CHECK ("cart"."revision" >= 0)
);
--> statement-breakpoint
CREATE TABLE "guest" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_digest" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_active_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone DEFAULT now() + interval '720 hours' NOT NULL,
	CONSTRAINT "guest_token_digest_unique" UNIQUE("token_digest"),
	CONSTRAINT "guest_lifetime" CHECK ("guest"."expires_at" = "guest"."last_active_at" + interval '720 hours'),
	CONSTRAINT "guest_digest_length" CHECK (octet_length("guest"."token_digest") = 32)
);
--> statement-breakpoint
CREATE TABLE "item" (
	"cart_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"seen_price_paise" bigint NOT NULL,
	"seen_revision" bigint NOT NULL,
	CONSTRAINT "item_cart_id_variant_id_pk" PRIMARY KEY("cart_id","variant_id"),
	CONSTRAINT "item_terms" CHECK ("item"."quantity" > 0 and "item"."seen_price_paise" > 0 and "item"."seen_revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "receipt" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cart_id" uuid NOT NULL,
	"request_key" uuid NOT NULL,
	"request_mac" "bytea" NOT NULL,
	"kind" text NOT NULL,
	"outcome" jsonb NOT NULL,
	"committed_revision" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cart_operation" UNIQUE("cart_id","request_key"),
	CONSTRAINT "receipt_kind" CHECK ("receipt"."kind" in ('add','set','remove','clear','touch')),
	CONSTRAINT "receipt_integrity" CHECK ("receipt"."committed_revision" >= 0 and octet_length("receipt"."request_mac") = 32)
);
--> statement-breakpoint
ALTER TABLE "cart" ADD CONSTRAINT "cart_guest_id_guest_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guest"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item" ADD CONSTRAINT "item_cart_id_cart_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."cart"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item" ADD CONSTRAINT "item_variant_id_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_cart_id_cart_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."cart"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "guest_expiry" ON "guest" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "guest_creation" ON "guest" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "item_variant" ON "item" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "receipt_creation" ON "receipt" USING btree ("created_at");