import { Module } from "@medusajs/framework/utils"
import SalesCommissionModuleService from "./service"

export const SALES_COMMISSION_MODULE = "salesCommission"

export default Module(SALES_COMMISSION_MODULE, {
  service: SalesCommissionModuleService,
})
