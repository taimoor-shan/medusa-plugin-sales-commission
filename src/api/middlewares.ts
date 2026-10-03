import {
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"
import { AdminAssignClient } from "./admin/customers/validators"
import {
  AdminCommissionPeriodParams,
  AdminCreateCommissionAdjustment,
  AdminCreateCommissionPayout,
} from "./admin/sales-commission/validators"
import { listSalesRepsQueryConfig } from "./admin/sales-reps/query-config"
import {
  AdminCreateSalesRep,
  AdminGetSalesRepsParams,
  AdminSetRepReferral,
  AdminUpdateSalesRep,
  AdminUploadSalesRepContract,
} from "./admin/sales-reps/validators"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/admin/sales-reps",
      method: "GET",
      middlewares: [
        validateAndTransformQuery(
          AdminGetSalesRepsParams,
          listSalesRepsQueryConfig
        ),
      ],
    },
    {
      matcher: "/admin/sales-reps",
      method: "POST",
      middlewares: [validateAndTransformBody(AdminCreateSalesRep)],
    },
    {
      matcher: "/admin/sales-reps/:id",
      method: "POST",
      middlewares: [validateAndTransformBody(AdminUpdateSalesRep)],
    },
    {
      matcher: "/admin/sales-reps/:id/contracts",
      method: "POST",
      // base64 of a 10 MB contract is ~13.4 MB
      bodyParser: { sizeLimit: "15mb" },
      middlewares: [validateAndTransformBody(AdminUploadSalesRepContract)],
    },
    {
      matcher: "/admin/sales-reps/:id/referral",
      method: "POST",
      middlewares: [validateAndTransformBody(AdminSetRepReferral)],
    },
    {
      matcher: "/admin/sales-reps/:id/adjustments",
      method: "POST",
      middlewares: [validateAndTransformBody(AdminCreateCommissionAdjustment)],
    },
    {
      matcher: "/admin/sales-reps/:id/payouts",
      method: "POST",
      middlewares: [validateAndTransformBody(AdminCreateCommissionPayout)],
    },
    {
      matcher: "/admin/sales-reps/:id/statement",
      method: "GET",
      middlewares: [validateAndTransformQuery(AdminCommissionPeriodParams, {})],
    },
    {
      matcher: "/admin/sales-commission/report",
      method: "GET",
      middlewares: [validateAndTransformQuery(AdminCommissionPeriodParams, {})],
    },
    {
      matcher: "/admin/customers/:id/sales-rep-assignment",
      method: "POST",
      middlewares: [validateAndTransformBody(AdminAssignClient)],
    },
  ],
})
