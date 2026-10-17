import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { loadPortalClientLink } from "../../../utils/client-links"
import { portalRep } from "../middlewares"

/**
 * The rep's client link: the code to share, whether it is switched on, and how
 * far each client who came through it has got. The code is made the first time
 * a rep asks. `?locale=` tells us the language their portal shows, so the
 * emails about their clients arrive in it.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const locale = typeof req.query.locale === "string" ? req.query.locale : null

  res.json({
    client_link: await loadPortalClientLink(req.scope, portalRep(req).id, { locale }),
  })
}
