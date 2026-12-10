CREATE TABLE "category" (
	"id" uuid PRIMARY KEY NOT NULL,
	"parent_id" uuid,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "category_slug_unique" UNIQUE("slug"),
	CONSTRAINT "not_self" CHECK ("category"."parent_id" <> "category"."id")
);
--> statement-breakpoint
CREATE TABLE "definition" (
	"id" uuid PRIMARY KEY NOT NULL,
	"category_id" uuid NOT NULL,
	"code" text NOT NULL,
	"label" text NOT NULL,
	"scope" text NOT NULL,
	"kind" text NOT NULL,
	"unit" text,
	"required" boolean NOT NULL,
	"filterable" boolean NOT NULL,
	"rules" jsonb NOT NULL,
	CONSTRAINT "definition_category_id_code_unique" UNIQUE("category_id","code"),
	CONSTRAINT "fact_scope" CHECK ("definition"."scope" in ('product','variant')),
	CONSTRAINT "fact_kind" CHECK ("definition"."kind" in ('number','boolean','choice','text','set'))
);
--> statement-breakpoint
CREATE TABLE "fact" (
	"id" uuid PRIMARY KEY NOT NULL,
	"product_id" uuid NOT NULL,
	"variant_id" uuid,
	"definition_id" uuid NOT NULL,
	"state" text NOT NULL,
	"number_value" numeric,
	"bool_value" boolean,
	"text_value" text,
	"set_value" text[],
	CONSTRAINT "typed_value" CHECK ("fact"."state" in ('known','unknown','inapplicable') and
    num_nonnulls("fact"."number_value","fact"."bool_value","fact"."text_value","fact"."set_value") =
    case when "fact"."state"='known' then 1 else 0 end)
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" uuid PRIMARY KEY NOT NULL,
	"product_id" uuid NOT NULL,
	"variant_id" uuid,
	"asset_path" text NOT NULL,
	"alt" text NOT NULL,
	"position" integer NOT NULL,
	"rights_ref" text NOT NULL,
	"approved" boolean NOT NULL,
	CONSTRAINT "valid_media" CHECK ("media"."position" >= 0 and length(trim("media"."alt")) > 0)
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" uuid PRIMARY KEY NOT NULL,
	"category_id" uuid NOT NULL,
	"brand" text NOT NULL,
	"model" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"function_text" text NOT NULL,
	"use_cases" text[] NOT NULL,
	"synthetic" boolean NOT NULL,
	"source" text NOT NULL,
	"reviewed_on" date NOT NULL,
	"status" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_status" CHECK ("product"."status" in ('draft','published','retired')),
	CONSTRAINT "has_uses" CHECK (cardinality("product"."use_cases") > 0)
);
--> statement-breakpoint
CREATE TABLE "variant" (
	"id" uuid PRIMARY KEY NOT NULL,
	"product_id" uuid NOT NULL,
	"sku" text NOT NULL,
	"option_key" text NOT NULL,
	"price_paise" bigint NOT NULL,
	"currency" char(3) NOT NULL,
	"stock" integer NOT NULL,
	"active" boolean NOT NULL,
	"revision" bigint DEFAULT 1 NOT NULL,
	CONSTRAINT "variant_sku_unique" UNIQUE("sku"),
	CONSTRAINT "variant_product_id_id_unique" UNIQUE("product_id","id"),
	CONSTRAINT "variant_product_id_option_key_unique" UNIQUE("product_id","option_key"),
	CONSTRAINT "valid_sku" CHECK ("variant"."sku" ~ '^[A-Z0-9-]+$'),
	CONSTRAINT "valid_terms" CHECK ("variant"."price_paise" > 0 and "variant"."currency"='INR' and "variant"."stock" >= 0 and "variant"."revision" > 0)
);
--> statement-breakpoint
ALTER TABLE "category" ADD CONSTRAINT "category_parent_id_category_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "definition" ADD CONSTRAINT "definition_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact" ADD CONSTRAINT "fact_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact" ADD CONSTRAINT "fact_definition_id_definition_id_fk" FOREIGN KEY ("definition_id") REFERENCES "public"."definition"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact" ADD CONSTRAINT "fact_product_id_variant_id_variant_product_id_id_fk" FOREIGN KEY ("product_id","variant_id") REFERENCES "public"."variant"("product_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_product_id_variant_id_variant_product_id_id_fk" FOREIGN KEY ("product_id","variant_id") REFERENCES "public"."variant"("product_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product" ADD CONSTRAINT "product_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variant" ADD CONSTRAINT "variant_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "category_parent" ON "category" USING btree ("parent_id");--> statement-breakpoint
CREATE UNIQUE INDEX "shared_fact" ON "fact" USING btree ("product_id","definition_id") WHERE "fact"."variant_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "option_fact" ON "fact" USING btree ("variant_id","definition_id") WHERE "fact"."variant_id" is not null;--> statement-breakpoint
CREATE INDEX "numeric_facet" ON "fact" USING btree ("definition_id","number_value");--> statement-breakpoint
CREATE INDEX "text_facet" ON "fact" USING btree ("definition_id","text_value");--> statement-breakpoint
CREATE UNIQUE INDEX "shared_media" ON "media" USING btree ("product_id","position") WHERE "media"."variant_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "option_media" ON "media" USING btree ("variant_id","position") WHERE "media"."variant_id" is not null;--> statement-breakpoint
CREATE INDEX "category_listing" ON "product" USING btree ("category_id","status","id");--> statement-breakpoint
CREATE INDEX "variant_listing" ON "variant" USING btree ("product_id","active","price_paise");
--> statement-breakpoint
CREATE FUNCTION validate_catalog_tree() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(651203);
  IF TG_TABLE_NAME = 'category' THEN
    IF EXISTS (
      WITH RECURSIVE ancestors AS (
        SELECT id, parent_id FROM category WHERE id = NEW.parent_id
        UNION SELECT c.id, c.parent_id FROM category c JOIN ancestors a ON a.parent_id = c.id
      ) SELECT FROM ancestors WHERE id = NEW.id
    ) OR EXISTS (SELECT FROM product WHERE category_id = NEW.parent_id) THEN
      RAISE EXCEPTION 'Category cycle or occupied parent';
    END IF;
  ELSIF NEW.status = 'published' AND (
    NOT EXISTS (SELECT FROM category WHERE id = NEW.category_id AND active)
    OR EXISTS (SELECT FROM category WHERE parent_id = NEW.category_id)
  ) THEN
    RAISE EXCEPTION 'Published products require active leaves';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER check_tree BEFORE INSERT OR UPDATE ON category
FOR EACH ROW EXECUTE FUNCTION validate_catalog_tree();
--> statement-breakpoint
CREATE TRIGGER check_leaf BEFORE INSERT OR UPDATE ON product
FOR EACH ROW EXECUTE FUNCTION validate_catalog_tree();
