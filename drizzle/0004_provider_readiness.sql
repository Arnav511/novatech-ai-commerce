CREATE TABLE "provider_campaign" (
	"singleton" boolean PRIMARY KEY DEFAULT true NOT NULL,
	"ledger_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"activation" uuid,
	CONSTRAINT "one_campaign" CHECK ("provider_campaign"."singleton")
);
--> statement-breakpoint
CREATE TABLE "evaluation_case" (
	"candidate" text NOT NULL,
	"run" integer NOT NULL,
	"case_id" text NOT NULL,
	"status" text NOT NULL,
	"report" jsonb,
	CONSTRAINT "evaluation_case_candidate_run_case_id_pk" PRIMARY KEY("candidate","run","case_id"),
	CONSTRAINT "case_state" CHECK ("evaluation_case"."run" between 0 and 3 and "evaluation_case"."status" in ('started','failed','done'))
);
--> statement-breakpoint
ALTER TABLE "usage" DROP CONSTRAINT "usage_valid";--> statement-breakpoint
ALTER TABLE "usage" ADD COLUMN "cached_tokens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "usage" ADD CONSTRAINT "usage_valid" CHECK ("usage"."attempt" between 1 and 3 and "usage"."input_tokens" between 0 and 4000
    and "usage"."cached_tokens" between 0 and "usage"."input_tokens"
    and "usage"."output_tokens" between 0 and 500 and "usage"."reserved_micro">0 and
    (("usage"."status" in ('held','uncertain') and "usage"."billed_micro" is null) or
    ("usage"."status"='settled' and "usage"."billed_micro" is not null and "usage"."billed_micro" between 0 and "usage"."reserved_micro")));