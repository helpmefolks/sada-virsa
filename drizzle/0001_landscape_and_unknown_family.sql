CREATE TYPE "public"."landscape" AS ENUM('domes', 'palms', 'dunes', 'hills', 'river', 'peaks');--> statement-breakpoint
ALTER TABLE "person" ALTER COLUMN "home_family_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "family" ADD COLUMN "landscape" "landscape" DEFAULT 'hills' NOT NULL;