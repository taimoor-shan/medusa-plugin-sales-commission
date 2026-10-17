import { emitEventStep } from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { SalesCommissionEvents } from "../events"
import { grantPortalAccessWorkflow } from "./grant-portal-access"
import { createRepReferralStep } from "./steps/create-rep-referral"
import { createSalesRepContractStep } from "./steps/create-sales-rep-contract"
import { createSalesRepStep } from "./steps/create-sales-rep"
import { createWelcomeTokenStep } from "./steps/create-welcome-token"
import { markApplicationDecidedStep } from "./steps/mark-application-decided"
import { resolveEffectiveFromStep } from "./steps/resolve-effective-from"
import { resolveLevel2ExpiryStep } from "./steps/resolve-level2-expiry"
import { validateRepApplicationStep } from "./steps/validate-rep-application"
import { validateRepReferralStep } from "./steps/validate-rep-referral"

export type ApproveRepApplicationWorkflowInput = {
  invite_id: string
  /** Percent of the recruit's clients' net sales the recruiter earns */
  level2_rate: number
  /** Months Level 2 lasts from today; null until the owner ends it */
  level2_months: number | null
  payout_currency_code?: string | null
  /** Percent clients who join through the new rep's link are credited at */
  client_rate?: number | null
  /** The signed contract, uploaded with the approval */
  contract?: {
    file_name: string
    mime_type: string
    content_base64: string
  } | null
  actor_id?: string | null
}

/**
 * The owner approves an application, and the whole onboarding happens at
 * once: the rep is created, the recruiter is linked as their referrer from
 * today on the agreed Level 2 terms, the rep gets a portal login, and the
 * welcome email carries a link to set a first password. If any step fails,
 * all of it is undone and the application stays waiting.
 */
export const approveRepApplicationWorkflow = createWorkflow(
  "approve-rep-application",
  function (input: ApproveRepApplicationWorkflowInput) {
    const application = validateRepApplicationStep(
      transform({ input }, ({ input }) => ({
        invite_id: input.invite_id,
        for_approval: true,
      }))
    )

    const salesRep = createSalesRepStep(
      transform({ application, input }, ({ application, input }) => {
        const { invite, recruiter } = application
        const company = invite.applicant_company
          ? `Company or tax number: ${invite.applicant_company}\n`
          : ""

        return {
          name: invite.applicant_name ?? invite.name,
          email: invite.email,
          phone: invite.applicant_phone,
          notes: `${company}Recruited by ${recruiter.name} through an invitation.`,
          payout_currency_code: input.payout_currency_code ?? null,
          default_client_rate: input.client_rate ?? null,
          // The language they applied in is the one their emails come in
          locale: invite.locale ?? null,
        }
      })
    )

    validateRepReferralStep(
      transform({ application, salesRep, input }, ({ application, salesRep, input }) => ({
        referred_sales_rep_id: salesRep.id,
        referrer_sales_rep_id: application.recruiter.id,
        level2_rate: input.level2_rate,
      }))
    )
    const from = resolveEffectiveFromStep()
    const until = resolveLevel2ExpiryStep(
      transform({ input }, ({ input }) => ({ months: input.level2_months ?? null }))
    )
    createRepReferralStep(
      transform(
        { application, salesRep, input, from, until },
        ({ application, salesRep, input, from, until }) => ({
          referrer_sales_rep_id: application.recruiter.id,
          referred_sales_rep_id: salesRep.id,
          level2_rate: input.level2_rate,
          starts_at: from,
          expires_at: until,
          created_by: input.actor_id ?? null,
        })
      )
    )

    grantPortalAccessWorkflow.runAsStep({
      input: transform({ salesRep }, ({ salesRep }) => ({
        sales_rep_id: salesRep.id,
      })),
    })

    when({ input }, ({ input }) => !!input.contract).then(() => {
      createSalesRepContractStep(
        transform({ input, salesRep }, ({ input, salesRep }) => ({
          ...input.contract!,
          sales_rep_id: salesRep.id,
          uploaded_by: input.actor_id ?? null,
        }))
      )
    })

    markApplicationDecidedStep(
      transform({ input, salesRep }, ({ input, salesRep }) => ({
        invite_id: input.invite_id,
        decision: "approved" as const,
        decided_by: input.actor_id ?? null,
        sales_rep_id: salesRep.id,
      }))
    )

    const welcome = createWelcomeTokenStep(
      transform({ salesRep }, ({ salesRep }) => ({ email: salesRep.email }))
    )

    emitEventStep({
      eventName: SalesCommissionEvents.APPLICATION_APPROVED,
      data: transform(
        { application, salesRep, welcome, input, until },
        ({ application, salesRep, welcome, input, until }) => ({
          invite_id: application.invite.id,
          sales_rep_id: salesRep.id,
          name: salesRep.name,
          email: salesRep.email,
          token: welcome.token,
          recruiter: {
            name: application.recruiter.name,
            email: application.recruiter.email,
          },
          level2_rate: input.level2_rate,
          level2_until: until ? new Date(until).toISOString() : null,
          locale: application.invite.locale ?? null,
        })
      ),
    })

    return new WorkflowResponse(
      transform({ salesRep, application }, ({ salesRep, application }) => ({
        sales_rep: salesRep,
        recruiter_id: application.recruiter.id,
      }))
    )
  }
)
