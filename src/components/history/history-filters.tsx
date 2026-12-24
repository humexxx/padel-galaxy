import {
  ANY_GROUP,
  hasFilters,
  NO_FILTERS,
  NO_GROUP,
  PERIODS,
  SIZES,
  type HistoryFilters as Filters,
  type Period,
  type Size,
} from "@/components/history/history"
import { Button } from "@/components/ui/button"
import { ChipRow, SelectChip } from "@/components/ui/chip"
import type { GroupRecord } from "@/lib/groups"

type Props = {
  value: Filters
  onChange: (next: Filters) => void
  /** Null until they load. */
  groups: GroupRecord[] | null
  /** An organizer's tool: a player has a handful of pozos and doesn't sort
   *  them by size. */
  bySize: boolean
  /** "5 de 24 pozos", while something is filtered. */
  count: string | null
}

export function HistoryFilters({ value, onChange, groups, bySize, count }: Props) {
  const groupOptions = [
    { value: ANY_GROUP, label: "Todos los grupos" },
    ...(groups ?? []).map((g) => ({ value: g.id, label: g.name })),
    { value: NO_GROUP, label: "Sin grupo" },
  ]
  if (!groupOptions.some((o) => o.value === value.groupId)) {
    groupOptions.push({ value: value.groupId, label: groups ? "Grupo desconocido" : "Grupo" })
  }

  return (
    <div className="sm:flex sm:items-center sm:gap-2">
      <ChipRow>
        <SelectChip
          label="Período"
          neutral="all"
          value={value.period}
          options={PERIODS}
          onChange={(period) => onChange({ ...value, period: period as Period })}
        />
        <SelectChip
          label="Grupo"
          neutral={ANY_GROUP}
          value={value.groupId}
          options={groupOptions}
          onChange={(groupId) => onChange({ ...value, groupId })}
        />
        {bySize && (
          <SelectChip
            label="Jugadores"
            neutral="all"
            value={value.size}
            options={SIZES}
            onChange={(size) => onChange({ ...value, size: size as Size })}
          />
        )}
      </ChipRow>
      {count && (
        <div className="-mb-2 flex min-h-10 items-center justify-between pl-4 sm:mb-0 sm:gap-2 sm:pl-2">
          <p className="text-sm text-muted-foreground">{count}</p>
          {hasFilters(value) && (
            <Button
              variant="ghost"
              size="sm"
              className="text-primary"
              onClick={() => onChange(NO_FILTERS)}
            >
              Borrar filtros
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
