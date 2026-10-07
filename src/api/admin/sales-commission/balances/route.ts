import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { balancesByRep, loadEveryLine } from "../../../../utils/balances"

/** What every rep with activity is owed, per currency. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const { approved_through, lines } = await loadEveryLine(req.scope)

  res.json({
    approved_through,
    balances: balancesByRep(lines, approved_through),
  })
}
