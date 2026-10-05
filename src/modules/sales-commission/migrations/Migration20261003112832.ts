import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261003112832 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "client_assignment" drop constraint if exists "client_assignment_customer_id_unique";`);
    this.addSql(`alter table if exists "commission_entry" drop constraint if exists "commission_entry_order_id_type_unique";`);
    this.addSql(`alter table if exists "sales_rep" drop constraint if exists "sales_rep_email_unique";`);
    this.addSql(`alter table if exists "rep_referral" drop constraint if exists "rep_referral_referred_sales_rep_id_unique";`);
    this.addSql(`create table if not exists "rep_referral" ("id" text not null, "referrer_sales_rep_id" text not null, "referred_sales_rep_id" text not null, "level2_rate" numeric not null, "starts_at" timestamptz not null, "ends_at" timestamptz null, "created_by" text null, "ended_by" text null, "raw_level2_rate" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "rep_referral_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_rep_referral_deleted_at" ON "rep_referral" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_rep_referral_referred_sales_rep_id_unique" ON "rep_referral" ("referred_sales_rep_id") WHERE ends_at IS NULL AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_rep_referral_referrer_sales_rep_id" ON "rep_referral" ("referrer_sales_rep_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "sales_rep" ("id" text not null, "name" text not null, "email" text not null, "phone" text null, "is_active" boolean not null default true, "notes" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "sales_rep_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_sales_rep_deleted_at" ON "sales_rep" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_sales_rep_email_unique" ON "sales_rep" ("email") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "commission_payout" ("id" text not null, "currency_code" text not null, "amount" numeric not null, "period" text not null, "paid_at" timestamptz not null, "reference" text null, "created_by" text null, "sales_rep_id" text not null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "commission_payout_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_payout_sales_rep_id" ON "commission_payout" ("sales_rep_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_payout_deleted_at" ON "commission_payout" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_payout_period" ON "commission_payout" ("period") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "commission_entry" ("id" text not null, "type" text check ("type" in ('direct', 'level2')) not null, "order_id" text not null, "order_display_id" integer not null, "order_created_at" timestamptz not null, "customer_id" text not null, "client_name" text not null, "source_sales_rep_id" text null, "client_assignment_id" text not null, "rep_referral_id" text null, "currency_code" text not null, "base_amount" numeric not null, "rate" numeric not null, "amount" numeric not null, "payment_id" text null, "earned_at" timestamptz not null, "period" text not null, "voided_at" timestamptz null, "void_period" text null, "void_reason" text null, "sales_rep_id" text not null, "raw_base_amount" jsonb not null, "raw_rate" jsonb not null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "commission_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_entry_sales_rep_id" ON "commission_entry" ("sales_rep_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_entry_deleted_at" ON "commission_entry" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_commission_entry_order_id_type_unique" ON "commission_entry" ("order_id", "type") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_entry_period" ON "commission_entry" ("period") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_entry_void_period" ON "commission_entry" ("void_period") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_entry_customer_id" ON "commission_entry" ("customer_id") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "commission_adjustment" ("id" text not null, "currency_code" text not null, "amount" numeric not null, "period" text not null, "reason" text not null, "order_id" text null, "created_by" text null, "sales_rep_id" text not null, "raw_amount" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "commission_adjustment_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_adjustment_sales_rep_id" ON "commission_adjustment" ("sales_rep_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_adjustment_deleted_at" ON "commission_adjustment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_commission_adjustment_period" ON "commission_adjustment" ("period") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "client_assignment" ("id" text not null, "customer_id" text not null, "commission_rate" numeric not null, "starts_at" timestamptz not null, "ends_at" timestamptz null, "created_by" text null, "ended_by" text null, "sales_rep_id" text not null, "raw_commission_rate" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "client_assignment_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_client_assignment_sales_rep_id" ON "client_assignment" ("sales_rep_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_client_assignment_deleted_at" ON "client_assignment" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_client_assignment_customer_id_unique" ON "client_assignment" ("customer_id") WHERE ends_at IS NULL AND deleted_at IS NULL;`);

    this.addSql(`create table if not exists "sales_rep_contract" ("id" text not null, "file_name" text not null, "mime_type" text not null, "size_bytes" integer not null, "content_base64" text not null, "uploaded_by" text null, "sales_rep_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "sales_rep_contract_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_sales_rep_contract_sales_rep_id" ON "sales_rep_contract" ("sales_rep_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_sales_rep_contract_deleted_at" ON "sales_rep_contract" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "commission_payout" add constraint "commission_payout_sales_rep_id_foreign" foreign key ("sales_rep_id") references "sales_rep" ("id") on update cascade;`);

    this.addSql(`alter table if exists "commission_entry" add constraint "commission_entry_sales_rep_id_foreign" foreign key ("sales_rep_id") references "sales_rep" ("id") on update cascade;`);

    this.addSql(`alter table if exists "commission_adjustment" add constraint "commission_adjustment_sales_rep_id_foreign" foreign key ("sales_rep_id") references "sales_rep" ("id") on update cascade;`);

    this.addSql(`alter table if exists "client_assignment" add constraint "client_assignment_sales_rep_id_foreign" foreign key ("sales_rep_id") references "sales_rep" ("id") on update cascade;`);

    this.addSql(`alter table if exists "sales_rep_contract" add constraint "sales_rep_contract_sales_rep_id_foreign" foreign key ("sales_rep_id") references "sales_rep" ("id") on update cascade;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "commission_payout" drop constraint if exists "commission_payout_sales_rep_id_foreign";`);

    this.addSql(`alter table if exists "commission_entry" drop constraint if exists "commission_entry_sales_rep_id_foreign";`);

    this.addSql(`alter table if exists "commission_adjustment" drop constraint if exists "commission_adjustment_sales_rep_id_foreign";`);

    this.addSql(`alter table if exists "client_assignment" drop constraint if exists "client_assignment_sales_rep_id_foreign";`);

    this.addSql(`alter table if exists "sales_rep_contract" drop constraint if exists "sales_rep_contract_sales_rep_id_foreign";`);

    this.addSql(`drop table if exists "rep_referral" cascade;`);

    this.addSql(`drop table if exists "sales_rep" cascade;`);

    this.addSql(`drop table if exists "commission_payout" cascade;`);

    this.addSql(`drop table if exists "commission_entry" cascade;`);

    this.addSql(`drop table if exists "commission_adjustment" cascade;`);

    this.addSql(`drop table if exists "client_assignment" cascade;`);

    this.addSql(`drop table if exists "sales_rep_contract" cascade;`);
  }

}
