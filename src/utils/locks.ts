import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

/**
 * Runs `job` while holding a lock on `key`, so two events about the same order
 * (two refunds in a row, a refund and a cancellation) are handled one after
 * the other instead of both reading the same state. Without a locking module
 * the job just runs.
 */
export const withLock = async <T>(
  container: MedusaContainer,
  key: string,
  job: () => Promise<T>
): Promise<T> => {
  const locking = container.resolve(Modules.LOCKING, { allowUnregistered: true })

  return locking ? locking.execute(key, job, { timeout: 15 }) : job()
}

/** What orders are locked by while their commission changes. */
export const orderLockKey = (orderId: string) => `sales-commission:order:${orderId}`

/** What a customer is locked by while a client link is applied to them. */
export const customerLockKey = (customerId: string) =>
  `sales-commission:customer:${customerId}`
