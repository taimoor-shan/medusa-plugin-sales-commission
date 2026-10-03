type Cell = string | number | null | undefined

// Spreadsheets run cells starting with these as formulas (CSV injection)
const FORMULA_PREFIX = /^[=+\-@\t\r]/

const cell = (value: Cell): string => {
  if (value === null || value === undefined) {
    return ""
  }
  if (typeof value === "number") {
    return String(value)
  }

  const text = FORMULA_PREFIX.test(value) ? `'${value}` : value

  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * RFC 4180 CSV with CRLF line endings and a UTF-8 byte order mark, so Excel
 * shows accented names correctly.
 */
export const toCsv = (headers: string[], rows: Cell[][]): string =>
  "﻿" +
  [headers, ...rows].map((row) => row.map(cell).join(",") + "\r\n").join("")
