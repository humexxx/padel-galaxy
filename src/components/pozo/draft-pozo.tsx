import { PageContainer } from "@/components/page-container"
import {
  GroupIcon,
  PlayArrowIcon,
  RepeatIcon,
  ScheduleIcon,
  SportsTennisIcon,
} from "@/components/icons"
import { PozoHeader } from "@/components/pozo/pozo-header"
import { StepButton } from "@/components/pozo/step-button"
import { useGhostTapGuard } from "@/components/pozo/use-ghost-tap-guard"
import { ActionBar } from "@/components/shell/action-bar"
import { List, ListRow, ListSection } from "@/components/ui/list"
import { Monogram } from "@/components/ui/monogram"
import {
  FORMAT_DESCRIPTIONS,
  FORMAT_LABELS,
  finalRoundIndex,
  formatOf,
  pozoSizeLabel,
  teamsOf,
} from "@/lib/pozo/format"
import type { Pozo } from "@/lib/pozo/types"

type Props = {
  pozo: Pozo
  /** Left out when the viewer can only look. */
  onStart?: () => void
  onChangeGroup?: (groupId: string | undefined) => void
}

/** In two columns the first and last rows aren't the ones with the corners:
 *  the list rounds them. */
const CELL = "sm:first:rounded-t-[4px] sm:last:rounded-b-[4px]"

/** A pozo that hasn't started: everything to check before it does. */
export function DraftPozo({ pozo, onStart, onChangeGroup }: Props) {
  const { guard } = useGhostTapGuard("draft")
  const { config } = pozo
  const format = formatOf(config)
  const teams = teamsOf(pozo)
  const nameOf = new Map(pozo.players.map((p) => [p.id, p.name]))
  const hasFinal = finalRoundIndex(pozo) !== null
  const rounds = hasFinal ? pozo.totalRounds - 1 : pozo.totalRounds

  return (
    <PageContainer {...guard}>
      <PozoHeader pozo={pozo} subtitle="Sin empezar" onChangeGroup={onChangeGroup} />

      {!onStart && (
        <p className="rounded-[20px] bg-secondary px-5 py-4 text-sm text-secondary-foreground">
          Todavía no empezó. Cuando arranque lo vas a poder seguir desde acá.
        </p>
      )}

      <List>
        <ListRow
          leading={format === "parejas" ? <GroupIcon /> : <RepeatIcon />}
          title={FORMAT_LABELS[format]}
          supporting={FORMAT_DESCRIPTIONS[format]}
        />
        <ListRow
          leading={<SportsTennisIcon />}
          title={`${config.courts} ${config.courts === 1 ? "cancha" : "canchas"}`}
          supporting={`${rounds} ${rounds === 1 ? "ronda" : "rondas"}${hasFinal ? " y una final" : ""} · ${pozo.totalRounds * config.courts} partidos`}
        />
        <ListRow
          leading={<ScheduleIcon />}
          title={`${config.totalDurationMin} minutos`}
          supporting={
            config.warmupMin === 0
              ? "Sin calentamiento"
              : `${(config.warmupIncludedInTotal ?? true) ? "Con" : "Más"} ${config.warmupMin} minutos de calentamiento`
          }
        />
      </List>

      <ListSection title={pozoSizeLabel(pozo)}>
        <List className="sm:grid sm:grid-cols-2 sm:overflow-hidden sm:rounded-[20px]">
          {teams
            ? teams.map((t) => {
                const names = [nameOf.get(t.playerA) ?? "—", nameOf.get(t.playerB) ?? "—"]
                return (
                  <ListRow
                    key={t.playerA}
                    className={CELL}
                    leading={
                      <span className="flex -space-x-3">
                        {names.map((name) => (
                          <Monogram key={name} name={name} className="ring-2 ring-card" />
                        ))}
                      </span>
                    }
                    title={names.map((name) => (
                      <span key={name} className="block truncate">
                        {name}
                      </span>
                    ))}
                  />
                )
              })
            : pozo.players.map((p) => (
                <ListRow
                  key={p.id}
                  className={CELL}
                  leading={<Monogram name={p.name} />}
                  title={p.name}
                />
              ))}
        </List>
      </ListSection>

      {onStart && (
        <ActionBar>
          <StepButton step="start" onClick={onStart}>
            <PlayArrowIcon filled />
            Comenzar pozo
          </StepButton>
        </ActionBar>
      )}
    </PageContainer>
  )
}
