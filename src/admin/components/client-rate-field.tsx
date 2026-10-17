import { Input, Label, Text } from "@medusajs/ui"
import { clientRateError } from "../lib/client-rate"

/** The standard rate for new clients, with what it does. Shared by the forms that set it. */
export const ClientRateField = ({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) => {
  const error = clientRateError(value)

  return (
    <div className="flex flex-col gap-y-2">
      <Label htmlFor={id}>Standard rate for new clients (%)</Label>
      <Input
        id={id}
        type="number"
        min={0}
        max={100}
        step="0.01"
        placeholder="Not set"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
      />
      {error ? (
        <Text size="small" className="text-ui-fg-error">
          {error}
        </Text>
      ) : (
        <Text size="small" className="text-ui-fg-subtle">
          What a client who joins through this rep's link is credited at, from
          the day they join. Empty keeps the link off until you set one. You
          can still change the rate for each client afterwards.
        </Text>
      )}
    </div>
  )
}
