import {
  acquireLockStep,
  releaseLockStep,
} from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { computeOrderCommissionStep } from "./steps/compute-order-commission"
import { convertCommissionEntriesStep } from "./steps/convert-commission-entries"
import { createCommissionEntriesStep } from "./steps/create-commission-entries"

export type RecordOrderCommissionWorkflowInput = { order_id: string }

/**
 * Records the commission a paid order earns. Safe to run any number of times:
 * an order is recorded once, and a per-order lock keeps the payment event and
 * the reconciliation job from racing.
 */
export const recordOrderCommissionWorkflow = createWorkflow(
  "record-order-commission",
  function (input: RecordOrderCommissionWorkflowInput) {
    const lockKey = transform(
      { input },
      ({ input }) => `sales-commission:order:${input.order_id}`
    )
    acquireLockStep({ key: lockKey, timeout: 30, ttl: 120 })

    const drafts = computeOrderCommissionStep(input)
    const converted = convertCommissionEntriesStep(drafts)
    const entries = createCommissionEntriesStep(converted)

    releaseLockStep({ key: lockKey })

    return new WorkflowResponse(entries)
  }
)
