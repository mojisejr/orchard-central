SET search_path TO public;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "activity_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"activity_type" varchar NOT NULL,
	"plot_name" varchar NOT NULL,
	"tree_id" varchar,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"notes" text,
	"next_action" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fertilizer_recipes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"recipe_type" text,
	"ingredients" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"times_used" integer DEFAULT 0 NOT NULL,
	"effectiveness_rating" numeric(3, 2),
	"effectiveness_count" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"tags" text[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "recipe_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recipe_type" text NOT NULL,
	"recipe_id" uuid NOT NULL,
	"plot_name" text NOT NULL,
	"amount_used" text,
	"notes" text,
	"effectiveness" integer,
	"effectiveness_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "spraying_recipes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"recipe_type" text,
	"chemicals" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ppe_required" text[] DEFAULT '{}' NOT NULL,
	"safety_notes" text,
	"times_used" integer DEFAULT 0 NOT NULL,
	"effectiveness_rating" numeric(3, 2),
	"effectiveness_count" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"tags" text[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_logs" ADD COLUMN IF NOT EXISTS "tree_id" varchar;
