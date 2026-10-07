export const SALES_REP_FIELDS = [
  "id",
  "name",
  "email",
  "phone",
  "notes",
  "is_active",
  "payout_currency_code",
  "created_at",
  "updated_at",
]

export const listSalesRepsQueryConfig = {
  defaults: SALES_REP_FIELDS,
  isList: true,
}

/** Everything but the file content */
export const CONTRACT_FIELDS = [
  "id",
  "file_name",
  "mime_type",
  "size_bytes",
  "uploaded_by",
  "created_at",
]
