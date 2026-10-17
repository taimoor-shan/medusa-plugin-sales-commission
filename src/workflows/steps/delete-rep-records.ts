import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { SALES_COMMISSION_MODULE } from "../../modules/sales-commission"
import SalesCommissionModuleService from "../../modules/sales-commission/service"

type PreviousInvite = {
  id: string
  status: string
  decided_by: string | null
  decided_at: Date | string | null
  decision_reason: string | null
}

type Undo = {
  invites: PreviousInvite[]
  invite_ids: string[]
  referral_ids: string[]
  assignment_ids: string[]
  contract_ids: string[]
}

const unique = (ids: string[]) => [...new Set(ids)]

/**
 * Takes away what belongs to a rep who is being deleted: invitations nobody has
 * answered are withdrawn, and the rep's invitations, the application that made
 * them a rep, their ended referrals and client assignments and their contracts
 * are deleted with them. What the rep's recruits became stays: an invitation
 * that was approved remains as the record of where that rep came from.
 *
 * Nothing here is money: the deletion was refused for a rep who has any. The
 * rows are soft-deleted, like the rep, and put back if a later step fails.
 */
export const deleteRepRecordsStep = createStep(
  "delete-rep-records",
  async (input: { id: string; deleted_by?: string | null }, { container }) => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const now = new Date()

    const [sent, createdFrom, asReferrer, asReferred, assignments, contracts] =
      await Promise.all([
        service.listRepInvites({ recruiter_sales_rep_id: input.id }),
        service.listRepInvites({ sales_rep_id: input.id }),
        service.listRepReferrals({ referrer_sales_rep_id: input.id }),
        service.listRepReferrals({ referred_sales_rep_id: input.id }),
        service.listClientAssignments({ sales_rep_id: input.id }),
        service.listSalesRepContracts({ sales_rep_id: input.id }),
      ])

    // Nobody has answered these: the links stop working
    const open = sent.filter((invite) => invite.status === "invited")
    const previous: PreviousInvite[] = open.map((invite) => ({
      id: invite.id,
      status: invite.status,
      decided_by: invite.decided_by,
      decided_at: invite.decided_at,
      decision_reason: invite.decision_reason,
    }))
    for (const invite of open) {
      await service.updateRepInvites({
        id: invite.id,
        status: "canceled",
        decided_by: input.deleted_by ?? null,
        decided_at: now,
        decision_reason: "The rep who invited them was deleted",
      })
    }

    const inviteIds = unique([
      // Approved ones stay: they are where an existing rep came from
      ...sent
        .filter((invite) => invite.status !== "approved")
        .map((invite) => invite.id),
      ...createdFrom.map((invite) => invite.id),
    ])
    const undo: Undo = {
      invites: previous,
      invite_ids: inviteIds,
      referral_ids: unique([...asReferrer, ...asReferred].map((row) => row.id)),
      assignment_ids: assignments.map((row) => row.id),
      contract_ids: contracts.map((row) => row.id),
    }

    if (undo.invite_ids.length) {
      await service.softDeleteRepInvites(undo.invite_ids)
    }
    if (undo.referral_ids.length) {
      await service.softDeleteRepReferrals(undo.referral_ids)
    }
    if (undo.assignment_ids.length) {
      await service.softDeleteClientAssignments(undo.assignment_ids)
    }
    if (undo.contract_ids.length) {
      await service.softDeleteSalesRepContracts(undo.contract_ids)
    }

    return new StepResponse(
      {
        withdrawn_invites: open.length,
        removed: {
          invites: undo.invite_ids.length,
          referrals: undo.referral_ids.length,
          assignments: undo.assignment_ids.length,
          contracts: undo.contract_ids.length,
        },
      },
      undo
    )
  },
  async (undo, { container }) => {
    if (!undo) {
      return
    }
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )

    if (undo.invite_ids.length) {
      await service.restoreRepInvites(undo.invite_ids)
    }
    if (undo.referral_ids.length) {
      await service.restoreRepReferrals(undo.referral_ids)
    }
    if (undo.assignment_ids.length) {
      await service.restoreClientAssignments(undo.assignment_ids)
    }
    if (undo.contract_ids.length) {
      await service.restoreSalesRepContracts(undo.contract_ids)
    }
    for (const invite of undo.invites) {
      await service.updateRepInvites({
        id: invite.id,
        status: invite.status as "invited",
        decided_by: invite.decided_by,
        decided_at: invite.decided_at ? new Date(invite.decided_at) : null,
        decision_reason: invite.decision_reason,
      })
    }
  }
)
