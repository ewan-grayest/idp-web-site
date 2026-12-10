import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * «Настройки сайта и интеграции» → «Логотип»: logo files for the header 0.1.1 (one per theme) and for Home 1.1
 * (Ewan, 2026-12-10). All empty to begin with, so both places keep the «ID» square until a file is chosen.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" ADD COLUMN "header_logo_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "header_logo_dark_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "home_logo_id" integer;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_header_logo_id_media_id_fk" FOREIGN KEY ("header_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_header_logo_dark_id_media_id_fk" FOREIGN KEY ("header_logo_dark_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_home_logo_id_media_id_fk" FOREIGN KEY ("home_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "site_settings_header_logo_idx" ON "site_settings" USING btree ("header_logo_id");
  CREATE INDEX "site_settings_header_logo_dark_idx" ON "site_settings" USING btree ("header_logo_dark_id");
  CREATE INDEX "site_settings_home_logo_idx" ON "site_settings" USING btree ("home_logo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "site_settings" DROP CONSTRAINT "site_settings_header_logo_id_media_id_fk";
  
  ALTER TABLE "site_settings" DROP CONSTRAINT "site_settings_header_logo_dark_id_media_id_fk";
  
  ALTER TABLE "site_settings" DROP CONSTRAINT "site_settings_home_logo_id_media_id_fk";
  
  DROP INDEX "site_settings_header_logo_idx";
  DROP INDEX "site_settings_header_logo_dark_idx";
  DROP INDEX "site_settings_home_logo_idx";
  ALTER TABLE "site_settings" DROP COLUMN "header_logo_id";
  ALTER TABLE "site_settings" DROP COLUMN "header_logo_dark_id";
  ALTER TABLE "site_settings" DROP COLUMN "home_logo_id";`)
}
