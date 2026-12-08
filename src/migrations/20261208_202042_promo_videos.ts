import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Studio → Promo video: one video becomes a list, shown in turn, each with a translatable file, an optional vertical
 * version for phones and its own background (Ewan, 2026-12-08). The video already uploaded moves into the list.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_studio_promo_videos_background" AS ENUM('frame', 'image');
  CREATE TABLE "studio_promo_videos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"show" boolean DEFAULT true,
  	"background" "enum_studio_promo_videos_background" DEFAULT 'frame',
  	"background_image_id" integer
  );
  
  CREATE TABLE "studio_promo_videos_locales" (
  	"video_id" integer,
  	"video_vertical_id" integer,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  ALTER TABLE "studio" DROP CONSTRAINT "studio_promo_video_id_media_id_fk";
  
  ALTER TABLE "studio" DROP CONSTRAINT "studio_promo_background_image_id_media_id_fk";
  
  DROP INDEX "studio_promo_video_idx";
  DROP INDEX "studio_promo_background_image_idx";
  ALTER TABLE "studio_promo_videos" ADD CONSTRAINT "studio_promo_videos_background_image_id_media_id_fk" FOREIGN KEY ("background_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "studio_promo_videos" ADD CONSTRAINT "studio_promo_videos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."studio"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "studio_promo_videos_locales" ADD CONSTRAINT "studio_promo_videos_locales_video_id_media_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "studio_promo_videos_locales" ADD CONSTRAINT "studio_promo_videos_locales_video_vertical_id_media_id_fk" FOREIGN KEY ("video_vertical_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "studio_promo_videos_locales" ADD CONSTRAINT "studio_promo_videos_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."studio_promo_videos"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "studio_promo_videos_order_idx" ON "studio_promo_videos" USING btree ("_order");
  CREATE INDEX "studio_promo_videos_parent_id_idx" ON "studio_promo_videos" USING btree ("_parent_id");
  CREATE INDEX "studio_promo_videos_background_image_idx" ON "studio_promo_videos" USING btree ("background_image_id");
  CREATE INDEX "studio_promo_videos_video_idx" ON "studio_promo_videos_locales" USING btree ("video_id","_locale");
  CREATE INDEX "studio_promo_videos_video_vertical_idx" ON "studio_promo_videos_locales" USING btree ("video_vertical_id","_locale");
  CREATE UNIQUE INDEX "studio_promo_videos_locales_locale_parent_id_unique" ON "studio_promo_videos_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "studio_promo_videos_locales_parent_id_idx" ON "studio_promo_videos_locales" USING btree ("_parent_id");
`)

  // The one video uploaded until now becomes the first in the list, for Russian (it was not translatable), with the
  // background chosen for it. An image background without an image, which the admin refuses, falls back to the frame
  await db.execute(sql`
  INSERT INTO "studio_promo_videos" ("_order", "_parent_id", "id", "show", "background", "background_image_id")
  SELECT 1, "id", substr(md5(random()::text || "id"::text), 1, 24), true,
    CASE WHEN "promo_background" = 'image' AND "promo_background_image_id" IS NOT NULL
      THEN 'image'::"enum_studio_promo_videos_background" ELSE 'frame'::"enum_studio_promo_videos_background" END,
    CASE WHEN "promo_background" = 'image' THEN "promo_background_image_id" END
  FROM "studio" WHERE "promo_video_id" IS NOT NULL;
  INSERT INTO "studio_promo_videos_locales" ("video_id", "_locale", "_parent_id")
  SELECT s."promo_video_id", 'ru', v."id" FROM "studio" s JOIN "studio_promo_videos" v ON v."_parent_id" = s."id"
  WHERE s."promo_video_id" IS NOT NULL;`)

  await db.execute(sql`
  ALTER TABLE "studio" DROP COLUMN "promo_video_id";
  ALTER TABLE "studio" DROP COLUMN "promo_background";
  ALTER TABLE "studio" DROP COLUMN "promo_background_image_id";
  DROP TYPE "public"."enum_studio_promo_background";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_studio_promo_background" AS ENUM('frame', 'image');
  ALTER TABLE "studio" ADD COLUMN "promo_video_id" integer;
  ALTER TABLE "studio" ADD COLUMN "promo_background" "enum_studio_promo_background" DEFAULT 'frame';
  ALTER TABLE "studio" ADD COLUMN "promo_background_image_id" integer;`)

  // Back to one video: the first in the list with a Russian file, and its background
  await db.execute(sql`
  UPDATE "studio" s SET
    "promo_video_id" = f."video_id",
    "promo_background" = f."background"::text::"enum_studio_promo_background",
    "promo_background_image_id" = f."background_image_id"
  FROM (
    SELECT DISTINCT ON (v."_parent_id") v."_parent_id", l."video_id", v."background", v."background_image_id"
    FROM "studio_promo_videos" v JOIN "studio_promo_videos_locales" l ON l."_parent_id" = v."id" AND l."_locale" = 'ru'
    WHERE l."video_id" IS NOT NULL
    ORDER BY v."_parent_id", v."_order"
  ) f
  WHERE f."_parent_id" = s."id";`)

  await db.execute(sql`
  ALTER TABLE "studio_promo_videos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "studio_promo_videos_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "studio_promo_videos" CASCADE;
  DROP TABLE "studio_promo_videos_locales" CASCADE;
  ALTER TABLE "studio" ADD CONSTRAINT "studio_promo_video_id_media_id_fk" FOREIGN KEY ("promo_video_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "studio" ADD CONSTRAINT "studio_promo_background_image_id_media_id_fk" FOREIGN KEY ("promo_background_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "studio_promo_video_idx" ON "studio" USING btree ("promo_video_id");
  CREATE INDEX "studio_promo_background_image_idx" ON "studio" USING btree ("promo_background_image_id");
  DROP TYPE "public"."enum_studio_promo_videos_background";`)
}
