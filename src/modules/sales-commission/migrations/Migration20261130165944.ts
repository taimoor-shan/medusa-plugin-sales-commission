import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261130165944 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "sales_rep" drop constraint if exists "sales_rep_card_slug_unique";`);
    this.addSql(`alter table if exists "sales_rep" add column if not exists "card_enabled" boolean not null default false, add column if not exists "card_slug" text null, add column if not exists "card_region" text null, add column if not exists "card_whatsapp" boolean not null default true;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_sales_rep_card_slug_unique" ON "sales_rep" ("card_slug") WHERE card_slug IS NOT NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_sales_rep_card_slug_unique";`);
    this.addSql(`alter table if exists "sales_rep" drop column if exists "card_enabled", drop column if exists "card_slug", drop column if exists "card_region", drop column if exists "card_whatsapp";`);
  }

}
