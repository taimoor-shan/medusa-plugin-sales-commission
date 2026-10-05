import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import path from "path"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"]
const MAX_BYTES = 10 * 1024 * 1024

export type CreateSalesRepContractStepInput = {
  sales_rep_id: string
  file_name: string
  mime_type: string
  content_base64: string
  uploaded_by?: string | null
}

const invalid = (message: string) =>
  new MedusaError(MedusaError.Types.INVALID_DATA, message)

export const createSalesRepContractStep = createStep(
  "create-sales-rep-contract",
  async (input: CreateSalesRepContractStepInput, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.retrieveSalesRep(input.sales_rep_id)

    if (!ALLOWED_TYPES.includes(input.mime_type)) {
      throw invalid("Contracts must be PDF, JPEG or PNG files")
    }
    // Buffer.from skips invalid characters, so a lossless round trip proves
    // the content is canonical base64 (a regex overflows on 10 MB inputs)
    const bytes = Buffer.from(input.content_base64, "base64")
    if (bytes.toString("base64") !== input.content_base64) {
      throw invalid("Contract content is not valid base64")
    }
    const size = bytes.length
    if (size === 0) {
      throw invalid("Contract file is empty")
    }
    if (size > MAX_BYTES) {
      throw invalid("Contract files can be at most 10 MB")
    }

    const contract = await service.createSalesRepContracts({
      sales_rep_id: input.sales_rep_id,
      // Keep only a plain file name: it ends up in a download header
      file_name: path.basename(input.file_name).replace(/[\x00-\x1f"\\]/g, "_"),
      mime_type: input.mime_type,
      size_bytes: size,
      content_base64: input.content_base64,
      uploaded_by: input.uploaded_by ?? null,
    })
    const { content_base64: _content, ...metadata } = contract

    return new StepResponse(metadata, contract.id)
  },
  async (contractId, { container }) => {
    if (!contractId) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    await service.deleteSalesRepContracts(contractId)
  }
)
