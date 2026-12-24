import { PERIODS, type GroupPeriod } from "@/components/pozo/group-view"
import { ChipRow, FilterChip, SelectChip } from "@/components/ui/chip"

type Props = {
  period: GroupPeriod
  onPeriodChange: (period: GroupPeriod) => void
  weekly: boolean
  onWeeklyChange: (weekly: boolean) => void
}

/** What the table and the chart count. */
export function GroupFilters({ period, onPeriodChange, weekly, onWeeklyChange }: Props) {
  return (
    <ChipRow role="group" aria-label="Qué se cuenta">
      <SelectChip
        label="Período"
        value={period}
        // There's always a period: none of them is "no filter".
        neutral=""
        options={PERIODS}
        onChange={(next) => onPeriodChange(next as GroupPeriod)}
      />
      <FilterChip selected={weekly} onClick={() => onWeeklyChange(!weekly)}>
        Mejor por semana
      </FilterChip>
    </ChipRow>
  )
}
