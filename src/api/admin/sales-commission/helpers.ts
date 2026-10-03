import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { toPeriod } from "../../../lib/period"
import { SALES_COMMISSION_MODULE } from "../../../modules/sales-commission"
import SalesCommissionModuleService from "../../../modules/sales-commission/service"
import { AdminCommissionPeriodParamsType } from "./validators"

/** The requested month, or the current one in the plugin's timezone. */
export const requestedPeriod = (req: MedusaRequest) => {
  const service: SalesCommissionModuleService = req.scope.resolve(
    SALES_COMMISSION_MODULE
  )
  const { timezone } = service.getOptions()
  const { period } = req.validatedQuery as AdminCommissionPeriodParamsType

  return { period: period ?? toPeriod(new Date(), timezone), timezone }
}

export const wantsCsv = (req: MedusaRequest) =>
  (req.validatedQuery as AdminCommissionPeriodParamsType).format === "csv"

export const sendCsv = (res: MedusaResponse, fileName: string, csv: string) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8")
  res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`)
  res.send(csv)
}

export const slug = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
