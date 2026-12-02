import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261202073136 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "sales_rep" add column if not exists "card_title" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "sales_rep" drop column if exists "card_title";`);
  }

}
