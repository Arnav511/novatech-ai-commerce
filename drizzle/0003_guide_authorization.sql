CREATE TABLE "authorization" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"turn_id" uuid NOT NULL,
	"cart_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"sku" text NOT NULL,
	"quantity" integer NOT NULL,
	"stock" integer NOT NULL,
	"price_paise" bigint NOT NULL,
	"sku_revision" bigint NOT NULL,
	"cart_revision" bigint NOT NULL,
	"mode" text NOT NULL,
	"state" text NOT NULL,
	"proof_mac" "bytea" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	CONSTRAINT "authorization_turn_id_unique" UNIQUE("turn_id"),
	CONSTRAINT "action_terms" CHECK ("authorization"."quantity">0 and "authorization"."stock">="authorization"."quantity" and "authorization"."price_paise">0
    and "authorization"."sku_revision">0 and "authorization"."cart_revision">=0 and octet_length("authorization"."proof_mac")=32),
	CONSTRAINT "action_state" CHECK ("authorization"."mode" in ('direct','confirmed') and "authorization"."state" in ('pending','granted','used','canceled','expired')
    and ("authorization"."state"='used')=("authorization"."used_at" is not null) and ("authorization"."mode"='confirmed' or "authorization"."state" in ('granted','used')))
);
--> statement-breakpoint
ALTER TABLE "receipt" ADD COLUMN "authorization_id" uuid;--> statement-breakpoint
ALTER TABLE "authorization" ADD CONSTRAINT "authorization_turn_id_turn_id_fk" FOREIGN KEY ("turn_id") REFERENCES "public"."turn"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "authorization" ADD CONSTRAINT "authorization_cart_id_cart_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."cart"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "authorization" ADD CONSTRAINT "authorization_variant_id_variant_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "action_cart_state" ON "authorization" USING btree ("cart_id","state");--> statement-breakpoint
CREATE INDEX "action_variant" ON "authorization" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "action_expiry" ON "authorization" USING btree ("expires_at");--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_authorization_id_authorization_id_fk" FOREIGN KEY ("authorization_id") REFERENCES "public"."authorization"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipt" ADD CONSTRAINT "receipt_authorization_id_unique" UNIQUE("authorization_id");
--> statement-breakpoint
-- A4. Only forward state transitions may change a signed authorization.
CREATE FUNCTION enforce_action_transition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (to_jsonb(OLD) - 'state' - 'used_at') IS DISTINCT FROM (to_jsonb(NEW) - 'state' - 'used_at')
     OR NOT ((OLD.state='pending' AND NEW.state IN ('granted','canceled','expired'))
          OR (OLD.state='granted' AND NEW.state='used')) THEN
    RAISE EXCEPTION 'Invalid authorization transition';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER action_transition BEFORE UPDATE ON "authorization"
  FOR EACH ROW EXECUTE FUNCTION enforce_action_transition();
