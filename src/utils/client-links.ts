import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MathBN,
  Modules,
} from "@medusajs/framework/utils"
import {
  ClientJoinedEvent,
  ClientNotLinkedEvent,
  SalesCommissionEvents,
} from "../events"
import {
  ClientLinkOutcome,
  clientLinkUrl,
  decideClientLink,
  needsOwnerAttention,
  newClientLinkCode,
  normalizeClientLinkCode,
  ReferredClientStatus,
  referredClientStatus,
} from "../lib/client-link"
import { SALES_COMMISSION_MODULE } from "../modules/sales-commission"
import SalesCommissionModuleService from "../modules/sales-commission/service"
import { assignClientWorkflow } from "../workflows/assign-client"
import { customerClientName } from "./client-name"
import { normalizeLocale } from "./invites"
import { customerLockKey, withLock } from "./locks"

/** The key in a customer's metadata where the storefront puts the code the client followed */
export const CLIENT_LINK_METADATA_KEY = "sales_rep_ref"

const rateOf = (value: unknown): number | null =>
  value === null || value === undefined
    ? null
    : MathBN.convert(value as number).toNumber()

const unique = <T>(values: T[]) => [...new Set(values)]

/** Gives the rep a new code, replacing any they had: the old link stops working. */
export const makeClientLinkCode = async (
  service: SalesCommissionModuleService,
  repId: string
): Promise<string> => {
  let failure: unknown
  // A code another rep already has fails the unique index: try another
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newClientLinkCode()
    try {
      await service.updateSalesReps({ id: repId, client_link_code: code })
      return code
    } catch (error) {
      failure = error
    }
  }
  throw failure
}

/** The rep's code, made the first time it is needed. */
export const ensureClientLinkCode = async (
  service: SalesCommissionModuleService,
  rep: { id: string; client_link_code?: string | null }
): Promise<string> =>
  rep.client_link_code ?? (await makeClientLinkCode(service, rep.id))

/** Whether the person is a client already: an order, or a rep, under any account with their email. */
const isExistingClient = async (
  container: MedusaContainer,
  service: SalesCommissionModuleService,
  customer: { id: string; email: string }
): Promise<boolean> => {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const emails = unique([customer.email, customer.email.trim().toLowerCase()])

  const { data: sameEmail } = await query.graph({
    entity: "customer",
    fields: ["id"],
    filters: { email: emails },
  })
  const customerIds = unique([customer.id, ...sameEmail.map((row) => row.id)])

  const [assignment] = await service.listClientAssignments(
    { customer_id: customerIds },
    { take: 1, select: ["id"] }
  )
  if (assignment) {
    return true
  }

  const [{ data: byAccount }, { data: byEmail }] = await Promise.all([
    query.graph({
      entity: "order",
      fields: ["id"],
      filters: { customer_id: customerIds },
      pagination: { take: 1 },
    }),
    query.graph({
      entity: "order",
      fields: ["id"],
      filters: { email: emails },
      pagination: { take: 1 },
    }),
  ])

  return byAccount.length > 0 || byEmail.length > 0
}

type LinkClaimRow = {
  id: string
  customer_id: string
  outcome: ClientLinkOutcome
  sales_rep_id: string | null
  assignment_id: string | null
}

export type ClaimResult =
  /** Nothing to apply: no such customer, a guest without an account, or no code on the account */
  | { status: "no_customer" | "no_account" | "no_code" }
  /** An earlier answer stands: a client is linked once, or not at all */
  | { status: "handled"; claim: LinkClaimRow }
  | { status: "claimed"; outcome: ClientLinkOutcome; claim: LinkClaimRow }

/**
 * Applies the client link a new customer followed, once. The storefront puts
 * the code in the customer's metadata when the account is created, so this
 * works from data alone: the `customer.created` subscriber calls it, and so
 * does the nightly job for any whose event was lost.
 *
 * Whoever answered first stands. A client is linked to one rep, forever, unless
 * the owner moves them; a later link can't take them over, and existing
 * customers can't be claimed at all (see `decideClientLink`).
 */
export const claimClientLink = async (
  container: MedusaContainer,
  customerId: string
): Promise<ClaimResult> =>
  withLock(container, customerLockKey(customerId), async () => {
    const service: SalesCommissionModuleService = container.resolve(
      SALES_COMMISSION_MODULE
    )
    const query = container.resolve(ContainerRegistrationKeys.QUERY)

    const [earlier] = await service.listLinkClaims(
      { customer_id: customerId },
      { take: 1 }
    )
    if (earlier) {
      return { status: "handled", claim: earlier as LinkClaimRow }
    }

    const {
      data: [customer],
    } = await query.graph({
      entity: "customer",
      fields: [
        "id",
        "email",
        "has_account",
        "metadata",
        "company_name",
        "first_name",
        "last_name",
      ],
      filters: { id: customerId },
    })
    if (!customer) {
      return { status: "no_customer" }
    }
    // Only a client who made an account is linked: a guest checkout is no sign-up
    if (!customer.has_account) {
      return { status: "no_account" }
    }
    const code = normalizeClientLinkCode(customer.metadata?.[CLIENT_LINK_METADATA_KEY])
    if (!code || !customer.email) {
      return { status: "no_code" }
    }

    const [rep] = await service.listSalesReps(
      { client_link_code: code },
      { take: 1 }
    )

    // A crash between making the assignment and writing the claim leaves an
    // assignment this link made: finish the claim instead of deciding afresh,
    // when the customer would now look like an existing client
    const [made] = rep
      ? await service.listClientAssignments(
          { customer_id: customer.id, source: "link", link_code: code },
          { take: 1 }
        )
      : []

    const decision = made
      ? { outcome: "credited" as ClientLinkOutcome, rate: rateOf(made.commission_rate) }
      : decideClientLink({
          rep: rep
            ? {
                email: rep.email,
                is_active: rep.is_active,
                default_client_rate: rateOf(rep.default_client_rate),
              }
            : null,
          customerEmail: customer.email,
          existingClient: rep
            ? await isExistingClient(container, service, {
                id: customer.id,
                email: customer.email,
              })
            : false,
        })

    let assignmentId: string | null = made?.id ?? null
    if (decision.outcome === "credited" && !made) {
      const { result } = await assignClientWorkflow(container).run({
        input: {
          customer_id: customer.id,
          sales_rep_id: rep!.id,
          commission_rate: decision.rate!,
          source: "link",
          link_code: code,
          actor_id: null,
        },
      })
      assignmentId = result.id
    }

    const clientName = customerClientName(customer)
    const claim = (await service.createLinkClaims({
      customer_id: customer.id,
      code,
      sales_rep_id: rep?.id ?? null,
      outcome: decision.outcome,
      assignment_id: assignmentId,
      client_name: clientName,
      client_email: customer.email,
    })) as LinkClaimRow

    const eventBus = container.resolve(Modules.EVENT_BUS)
    if (decision.outcome === "credited") {
      const data: ClientJoinedEvent = {
        claim_id: claim.id,
        customer_id: customer.id,
        client_name: clientName,
        client_email: customer.email,
        sales_rep_id: rep!.id,
        rep_name: rep!.name,
        rep_email: rep!.email,
        rate: decision.rate!,
        locale: normalizeLocale(rep!.locale),
      }
      await eventBus.emit({ name: SalesCommissionEvents.CLIENT_JOINED, data })
    } else if (rep && needsOwnerAttention(decision.outcome)) {
      const data: ClientNotLinkedEvent = {
        claim_id: claim.id,
        customer_id: customer.id,
        client_name: clientName,
        client_email: customer.email,
        sales_rep_id: rep.id,
        rep_name: rep.name,
        outcome: decision.outcome as ClientNotLinkedEvent["outcome"],
      }
      await eventBus.emit({ name: SalesCommissionEvents.CLIENT_NOT_LINKED, data })
    }

    return { status: "claimed", outcome: decision.outcome, claim }
  })

export type PortalClientLink = {
  code: string
  /** The link links clients: false while the owner hasn't set the rep's standard rate */
  active: boolean
  reason: "no_rate" | null
  rate: number | null
  referred: {
    id: string
    name: string
    joined_at: string
    status: ReferredClientStatus
  }[]
  summary: Record<ReferredClientStatus, number>
}

/**
 * What a rep sees on their "bring clients" page: the code, whether it is on,
 * and how far each client who came through it has got. Only clients still
 * theirs: one the owner moved to someone else drops out.
 */
export const loadPortalClientLink = async (
  container: MedusaContainer,
  repId: string,
  { locale }: { locale?: string | null } = {}
): Promise<PortalClientLink> => {
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const rep = await service.retrieveSalesRep(repId)

  // The emails about their clients come in the language their portal shows
  const language = normalizeLocale(locale)
  if (language && language !== rep.locale) {
    await service.updateSalesReps({ id: rep.id, locale: language })
  }
  const code = await ensureClientLinkCode(service, rep)
  const rate = rateOf(rep.default_client_rate)

  const { data: assignments } = await query.graph({
    entity: "client_assignment",
    fields: [
      "id",
      "customer_id",
      "starts_at",
      "customer.email",
      "customer.company_name",
      "customer.first_name",
      "customer.last_name",
    ],
    filters: { sales_rep_id: rep.id, source: "link", ends_at: null },
    pagination: { order: { starts_at: "DESC" } },
  })

  const customerIds = assignments.map((assignment) => assignment.customer_id)
  const [{ data: orders }, entries] = customerIds.length
    ? await Promise.all([
        query.graph({
          entity: "order",
          fields: ["id", "customer_id", "created_at", "canceled_at"],
          filters: { customer_id: customerIds },
        }),
        service.listCommissionEntries(
          { sales_rep_id: rep.id, customer_id: customerIds, voided_at: null },
          { select: ["customer_id"] }
        ),
      ])
    : [{ data: [] as any[] }, [] as { customer_id: string }[]]

  const referred = assignments.map((assignment) => {
    const joined = new Date(assignment.starts_at)

    return {
      id: assignment.id,
      name: customerClientName(assignment.customer ?? {}) || "Client",
      joined_at: joined.toISOString(),
      status: referredClientStatus({
        orders: orders.filter(
          (order) =>
            order.customer_id === assignment.customer_id &&
            !order.canceled_at &&
            new Date(order.created_at) >= joined
        ).length,
        commissionEntries: entries.filter(
          (entry) => entry.customer_id === assignment.customer_id
        ).length,
      }),
    }
  })

  return {
    code,
    active: rate !== null,
    reason: rate === null ? "no_rate" : null,
    rate,
    referred,
    summary: {
      registered: referred.filter((client) => client.status === "registered").length,
      ordered: referred.filter((client) => client.status === "ordered").length,
      paid: referred.filter((client) => client.status === "paid").length,
    },
  }
}

export type AdminClientLink = {
  code: string
  link: string | null
  active: boolean
  reason: "no_rate" | "rep_inactive" | null
  rate: number | null
  /** The latest clients who followed the link, and what became of each */
  claims: {
    id: string
    created_at: string
    outcome: ClientLinkOutcome
    client_name: string
    client_email: string
  }[]
}

/**
 * The owner's view of a rep's client link: whether it works, and who came
 * through it. A rep from before client links has no code yet; the first look
 * makes it, as the rep's own portal page does.
 */
export const loadAdminClientLink = async (
  container: MedusaContainer,
  repId: string
): Promise<AdminClientLink> => {
  const service: SalesCommissionModuleService = container.resolve(
    SALES_COMMISSION_MODULE
  )
  const rep = await service.retrieveSalesRep(repId)
  const code = await ensureClientLinkCode(service, rep)
  const rate = rateOf(rep.default_client_rate)

  const claims = await service.listLinkClaims(
    { sales_rep_id: rep.id },
    { order: { created_at: "DESC" }, take: 25 }
  )

  return {
    code,
    link: clientLinkUrl(service.getOptions().storefront_url, code),
    active: rep.is_active && rate !== null,
    reason: !rep.is_active ? "rep_inactive" : rate === null ? "no_rate" : null,
    rate,
    claims: claims.map((claim) => ({
      id: claim.id,
      created_at: new Date(claim.created_at).toISOString(),
      outcome: claim.outcome as ClientLinkOutcome,
      client_name: claim.client_name,
      client_email: claim.client_email,
    })),
  }
}
