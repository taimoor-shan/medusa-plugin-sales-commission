import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { sdk } from "../lib/client"
import { currentYear, formatMoney, monthLabel } from "../lib/format"
import { RepBalance } from "../lib/types"
import { Loading } from "./loading"

/** One figure with its label, as a card. */
export const Metric = ({
  label,
  value,
  hint,
  tone = "base",
}: {
  label: string
  value: string
  hint?: string
  tone?: "base" | "warn"
}) => (
  <div className="bg-ui-bg-subtle border-ui-border-base flex flex-col gap-y-1 rounded-lg border px-4 py-3">
    <Text size="xsmall" leading="compact" className="text-ui-fg-subtle">
      {label}
    </Text>
    <Text
      size="xlarge"
      leading="compact"
      weight="plus"
      className={tone === "warn" ? "text-ui-tag-orange-text" : "text-ui-fg-base"}
    >
      {value}
    </Text>
    {hint && (
      <Text size="xsmall" leading="compact" className="text-ui-fg-muted">
        {hint}
      </Text>
    )}
  </div>
)

const EMPTY = (currency_code: string) => ({
  currency_code,
  earned: 0,
  paid: 0,
  balance: 0,
  approved_earned: 0,
  open_earned: 0,
  payable: 0,
  to_recover: 0,
})

/** Every currency with a balance, a payout or an unpaid order. */
const currencyCodes = (data: RepBalance) =>
  [
    ...new Set([
      ...data.balances.map((b) => b.currency_code),
      ...data.pending.map((p) => p.currency_code),
    ]),
  ].sort()

/**
 * What the rep is owed across every month, per currency: what can be paid
 * now, what is earned but waits for its month to be approved, and what was
 * paid ahead and is netted from what they earn next.
 */
export const BalanceSection = ({ repId }: { repId: string }) => {
  const { data, isLoading } = useQuery({
    queryKey: ["sales-rep-balance", repId],
    queryFn: () =>
      sdk.client.fetch<RepBalance>(`/admin/sales-reps/${repId}/balance`),
  })
  const year = currentYear()

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col items-start justify-between gap-1 px-6 py-4 md:flex-row md:items-center">
        <Heading level="h2">Balance</Heading>
        {data && (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {data.approved_through
              ? `Months approved through ${monthLabel(data.approved_through)}`
              : "No month approved yet"}
          </Text>
        )}
      </div>

      {isLoading || !data ? (
        <Loading />
      ) : data.balances.length === 0 && data.pending.length === 0 ? (
        <div className="px-6 py-4">
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Nothing earned or paid yet.
          </Text>
        </div>
      ) : (
        currencyCodes(data).map((currency) => {
          const balance = data.balances.find((b) => b.currency_code === currency) ?? EMPTY(currency)
          const pending = data.pending.find((p) => p.currency_code === currency)
          const money = (amount: number) => formatMoney(amount, currency)

          return (
            <div key={currency} className="flex flex-col gap-y-3 px-6 py-4">
              <div>
                <Badge size="2xsmall" color="grey">
                  {currency.toUpperCase()}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                <Metric
                  label="Pending"
                  value={money(pending?.amount ?? 0)}
                  hint={
                    pending
                      ? `${pending.orders} ${pending.orders === 1 ? "order" : "orders"} not paid yet`
                      : "No unpaid orders"
                  }
                />
                <Metric
                  label="Payable now"
                  value={money(balance.payable)}
                  hint="Due on the next run"
                />
                <Metric
                  label="Earned, not payable yet"
                  value={money(balance.open_earned)}
                  hint="Waits for its month to be approved"
                />
                <Metric
                  label={`Paid in ${year}`}
                  value={money(data.paid_this_year[currency] ?? 0)}
                />
                <Metric
                  label="To recover"
                  value={money(balance.to_recover)}
                  hint={
                    balance.to_recover > 0
                      ? "Paid ahead. Netted from what they earn next"
                      : "Nothing owed back"
                  }
                  tone={balance.to_recover > 0 ? "warn" : "base"}
                />
              </div>
            </div>
          )
        })
      )}
    </Container>
  )
}
