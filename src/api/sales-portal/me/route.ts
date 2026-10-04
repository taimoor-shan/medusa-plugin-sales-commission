import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { portalRep } from "../middlewares"

/** The signed-in rep's profile: name, email and phone, no internal notes. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ sales_rep: portalRep(req) })
}
