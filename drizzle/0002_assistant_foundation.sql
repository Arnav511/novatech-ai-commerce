CREATE TABLE "bucket" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scope" text NOT NULL,
	"subject_digest" "bytea" NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"window_end" timestamp with time zone NOT NULL,
	"limit_units" bigint NOT NULL,
	"used_units" bigint DEFAULT 0 NOT NULL,
	"held_units" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "quota_window" UNIQUE("scope","subject_digest","window_start"),
	CONSTRAINT "bucket_balance" CHECK ("bucket"."window_start"<"bucket"."window_end" and "bucket"."limit_units">0 and "bucket"."used_units">=0
    and "bucket"."held_units">=0 and "bucket"."used_units"+"bucket"."held_units"<="bucket"."limit_units")
);
--> statement-breakpoint
CREATE TABLE "hold" (
	"usage_id" uuid NOT NULL,
	"bucket_id" uuid NOT NULL,
	"amount_micro" bigint NOT NULL,
	CONSTRAINT "hold_usage_id_bucket_id_pk" PRIMARY KEY("usage_id","bucket_id"),
	CONSTRAINT "positive_hold" CHECK ("hold"."amount_micro">0)
);
--> statement-breakpoint
CREATE TABLE "invite" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code_digest" "bytea" NOT NULL,
	"role" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"redeemed_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "invite_code_digest_unique" UNIQUE("code_digest"),
	CONSTRAINT "invite_valid" CHECK (octet_length("invite"."code_digest")=32 and "invite"."role" in ('owner','tester','judge'))
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invite_id" uuid NOT NULL,
	"guest_id" uuid NOT NULL,
	"secret_digest" "bytea" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "session_invite_id_unique" UNIQUE("invite_id"),
	CONSTRAINT "session_secret_digest_unique" UNIQUE("secret_digest"),
	CONSTRAINT "session_digest" CHECK (octet_length("session"."secret_digest")=32)
);
--> statement-breakpoint
CREATE TABLE "turn" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"request_key" uuid NOT NULL,
	"input_mac" "bytea" NOT NULL,
	"context" jsonb,
	"state" text NOT NULL,
	"result" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "session_key" UNIQUE("session_id","request_key"),
	CONSTRAINT "turn_valid" CHECK (octet_length("turn"."input_mac")=32 and "turn"."state" in ('pending','done','failed','reset'))
);
--> statement-breakpoint
CREATE TABLE "usage" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"turn_id" uuid,
	"attempt" integer NOT NULL,
	"model" text NOT NULL,
	"rate_version" text NOT NULL,
	"simulated" boolean NOT NULL,
	"input_tokens" integer NOT NULL,
	"output_tokens" integer NOT NULL,
	"reserved_micro" bigint NOT NULL,
	"billed_micro" bigint,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "turn_attempt" UNIQUE("turn_id","attempt"),
	CONSTRAINT "usage_valid" CHECK ("usage"."attempt" between 1 and 3 and "usage"."input_tokens" between 0 and 4000
    and "usage"."output_tokens" between 0 and 500 and "usage"."reserved_micro">0 and
    (("usage"."status" in ('held','uncertain') and "usage"."billed_micro" is null) or
    ("usage"."status"='settled' and "usage"."billed_micro" is not null and "usage"."billed_micro" between 0 and "usage"."reserved_micro")))
);
--> statement-breakpoint
ALTER TABLE "hold" ADD CONSTRAINT "hold_usage_id_usage_id_fk" FOREIGN KEY ("usage_id") REFERENCES "public"."usage"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hold" ADD CONSTRAINT "hold_bucket_id_bucket_id_fk" FOREIGN KEY ("bucket_id") REFERENCES "public"."bucket"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_invite_id_invite_id_fk" FOREIGN KEY ("invite_id") REFERENCES "public"."invite"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_guest_id_guest_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."guest"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn" ADD CONSTRAINT "turn_session_id_session_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage" ADD CONSTRAINT "usage_turn_id_turn_id_fk" FOREIGN KEY ("turn_id") REFERENCES "public"."turn"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bucket_expiry" ON "bucket" USING btree ("window_end");--> statement-breakpoint
CREATE INDEX "hold_bucket" ON "hold" USING btree ("bucket_id");--> statement-breakpoint
CREATE INDEX "invite_expiry" ON "invite" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "session_expiry" ON "session" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "session_guest" ON "session" USING btree ("guest_id");--> statement-breakpoint
CREATE UNIQUE INDEX "one_active_turn" ON "turn" USING btree ("session_id") WHERE "turn"."state"='pending';--> statement-breakpoint
CREATE INDEX "turn_expiry" ON "turn" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "usage_status" ON "usage" USING btree ("status","created_at");