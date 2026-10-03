import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils"

/** Streams a stored contract; only admins reach this route. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const {
    data: [contract],
  } = await query.graph({
    entity: "sales_rep_contract",
    fields: ["id", "file_name", "mime_type", "content_base64"],
    filters: { id: req.params.contract_id, sales_rep_id: req.params.id },
  })

  if (!contract) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Contract ${req.params.contract_id} was not found`
    )
  }

  const bytes = Buffer.from(contract.content_base64, "base64")

  res.setHeader("Content-Type", contract.mime_type)
  res.setHeader("Content-Length", bytes.length)
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${contract.file_name}"; filename*=UTF-8''${encodeURIComponent(
      contract.file_name
    )}`
  )
  res.setHeader("Cache-Control", "private, no-store")
  res.send(bytes)
}
