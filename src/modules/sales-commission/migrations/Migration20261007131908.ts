import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261007131908 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "rep_invite" drop constraint if exists "rep_invite_email_unique";`);
    this.addSql(`alter table if exists "rep_invite" drop constraint if exists "rep_invite_token_hash_unique";`);
    this.addSql(`alter table if exists "period_approval" drop constraint if exists "period_approval_period_unique";`);
    this.addSql(`alter table if exists "fx_rate" drop constraint if exists "fx_rate_base_currency_code_quote_currency_code_rate_date_unique";`);
    this.addSql(`create table if not exists "fx_rate" ("id" text not null, "base_currency_code" text not null, "quote_currency_code" text not null, "rate_date" text not null, "rate" numeric not null, "source" text not null, "created_by" text null, "raw_rate" jsonb not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "fx_rate_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_fx_rate_deleted_at" ON "fx_rate" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_fx_rate_base_currency_code_quote_currency_code_rate_date_unique" ON "fx_rate" ("base_currency_code", "quote_currency_code", "rate_date") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "period_approval" ("id" text not null, "period" text not null, "approved_by" text null, "approved_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "period_approval_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_period_approval_deleted_at" ON "period_approval" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_period_approval_period_unique" ON "period_approval" ("period") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "rep_invite" ("id" text not null, "recruiter_sales_rep_id" text not null, "email" text not null, "name" text not null, "note" text null, "token_hash" text not null, "status" text check ("status" in ('invited', 'applied', 'approved', 'declined', 'canceled')) not null default 'invited', "expires_at" timestamptz not null, "locale" text null, "last_sent_at" timestamptz null, "applicant_name" text null, "applicant_phone" text null, "applicant_company" text null, "requested_currency_code" text null, "terms_accepted_at" timestamptz null, "applied_at" timestamptz null, "decided_by" text null, "decided_at" timestamptz null, "decision_reason" text null, "sales_rep_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "rep_invite_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_rep_invite_deleted_at" ON "rep_invite" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_rep_invite_token_hash_unique" ON "rep_invite" ("token_hash") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_rep_invite_email_unique" ON "rep_invite" ("email") WHERE status IN ('invited', 'applied') AND deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_rep_invite_recruiter_sales_rep_id" ON "rep_invite" ("recruiter_sales_rep_id") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "rep_referral" add column if not exists "expires_at" timestamptz null;`);

    this.addSql(`alter table if exists "sales_rep" add column if not exists "payout_currency_code" text null;`);

    this.addSql(`alter table if exists "commission_payout" add column if not exists "run_id" text null, add column if not exists "payable_before" numeric null, add column if not exists "raw_payable_before" jsonb null;`);

    this.addSql(`alter table if exists "commission_entry" add column if not exists "settlement_currency_code" text null, add column if not exists "settlement_amount" numeric null, add column if not exists "fx_rate" numeric null, add column if not exists "fx_rate_date" text null, add column if not exists "fx_source" text null, add column if not exists "raw_settlement_amount" jsonb null, add column if not exists "raw_fx_rate" jsonb null;`);

    this.addSql(`alter table if exists "commission_adjustment" add column if not exists "kind" text null, add column if not exists "source_id" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "fx_rate" cascade;`);

    this.addSql(`drop table if exists "period_approval" cascade;`);

    this.addSql(`drop table if exists "rep_invite" cascade;`);

    this.addSql(`alter table if exists "rep_referral" drop column if exists "expires_at";`);

    this.addSql(`alter table if exists "sales_rep" drop column if exists "payout_currency_code";`);

    this.addSql(`alter table if exists "commission_payout" drop column if exists "run_id", drop column if exists "payable_before", drop column if exists "raw_payable_before";`);

    this.addSql(`alter table if exists "commission_entry" drop column if exists "settlement_currency_code", drop column if exists "settlement_amount", drop column if exists "fx_rate", drop column if exists "fx_rate_date", drop column if exists "fx_source", drop column if exists "raw_settlement_amount", drop column if exists "raw_fx_rate";`);

    this.addSql(`alter table if exists "commission_adjustment" drop column if exists "kind", drop column if exists "source_id";`);
  }

}
