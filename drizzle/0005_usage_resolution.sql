CREATE TABLE "usage_resolution" (
	"id" uuid PRIMARY KEY NOT NULL,
	"usage_id" uuid NOT NULL,
	"method" text NOT NULL,
	"evidence_sha256" char(64) NOT NULL,
	"previous_micro" bigint,
	"accounted_micro" bigint NOT NULL,
	"input_tokens" integer,
	"cached_tokens" integer,
	"output_tokens" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usage_resolution_evidence_sha256_unique" UNIQUE("evidence_sha256"),
	CONSTRAINT "resolution_method" UNIQUE("usage_id","method"),
	CONSTRAINT "resolution_valid" CHECK ("usage_resolution"."evidence_sha256" ~ '^[a-f0-9]{64}$' and "usage_resolution"."accounted_micro">=0 and
    ("usage_resolution"."previous_micro" is null or "usage_resolution"."previous_micro">="usage_resolution"."accounted_micro") and
    (("usage_resolution"."method"='maximum' and "usage_resolution"."previous_micro" is null and "usage_resolution"."accounted_micro">0 and
       "usage_resolution"."input_tokens" is null and "usage_resolution"."output_tokens" is null and "usage_resolution"."cached_tokens" is null) or
     ("usage_resolution"."method"='verified' and "usage_resolution"."input_tokens" is not null and "usage_resolution"."cached_tokens" is not null and "usage_resolution"."output_tokens" is not null
       and "usage_resolution"."input_tokens" between 1 and 4000 and "usage_resolution"."output_tokens" between 0 and 500 and "usage_resolution"."cached_tokens" between 0 and "usage_resolution"."input_tokens")))
);
--> statement-breakpoint
ALTER TABLE "usage_resolution" ADD CONSTRAINT "usage_resolution_usage_id_usage_id_fk" FOREIGN KEY ("usage_id") REFERENCES "public"."usage"("id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
CREATE FUNCTION deny_resolution_edit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Usage resolutions are append-only';
END
$$;
--> statement-breakpoint
CREATE TRIGGER preserve_resolution BEFORE UPDATE OR DELETE ON usage_resolution
FOR EACH ROW EXECUTE FUNCTION deny_resolution_edit();
