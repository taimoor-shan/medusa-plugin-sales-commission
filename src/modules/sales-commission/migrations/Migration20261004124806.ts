import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261004124806 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "sales_rep" drop constraint if exists "sales_rep_auth_identity_id_unique";`);
    this.addSql(`alter table if exists "sales_rep" add column if not exists "auth_identity_id" text null;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_sales_rep_auth_identity_id_unique" ON "sales_rep" ("auth_identity_id") WHERE auth_identity_id IS NOT NULL AND deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_sales_rep_auth_identity_id_unique";`);
    this.addSql(`alter table if exists "sales_rep" drop column if exists "auth_identity_id";`);
  }

}
