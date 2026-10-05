import { Select } from "@medusajs/ui"
import { recentPeriods } from "../lib/format"

export const PeriodSelect = ({
  value,
  onChange,
}: {
  value: string
  onChange: (period: string) => void
}) => (
  <div className="w-44">
    <Select size="small" value={value} onValueChange={onChange}>
      <Select.Trigger>
        <Select.Value />
      </Select.Trigger>
      <Select.Content>
        {recentPeriods().map((period) => (
          <Select.Item key={period.value} value={period.value}>
            {period.label}
          </Select.Item>
        ))}
      </Select.Content>
    </Select>
  </div>
)
