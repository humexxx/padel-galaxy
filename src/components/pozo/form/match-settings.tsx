import { matchesHint } from "@/components/pozo/form/summary"
import type { PozoFormState } from "@/components/pozo/form/use-pozo-form"
import { List, ListRow, ListSection, SwitchRow } from "@/components/ui/list"
import { Stepper } from "@/components/ui/stepper"

/** Wide enough for the longest value, so a button never moves while it is
 *  being tapped. */
const stepperClass = "[&_output]:w-18"

const minutes = (n: number) => `${n}\u00a0min`

export function MatchSettings({ form }: { form: PozoFormState }) {
  const { byPairs, config, timeError } = form
  const { matchesPerPlayer, totalDurationMin, warmupMin, warmupIncludedInTotal } = config
  const matchesLabel = byPairs ? "Partidos por pareja" : "Partidos por jugador"

  return (
    <ListSection data-issue="time" title="Partidos y tiempo">
      <List>
        <ListRow
          title={<span className="whitespace-normal">{matchesLabel}</span>}
          supporting={matchesHint(form)}
          action={
            <Stepper
              label={matchesLabel}
              value={matchesPerPlayer}
              onChange={form.setMatches}
              min={1}
              max={50}
              className={stepperClass}
            />
          }
        />
        <ListRow
          title="Duración"
          supporting={
            timeError && (
              <span className="text-destructive">Tiene que superar al calentamiento</span>
            )
          }
          action={
            <Stepper
              label="Duración"
              value={totalDurationMin}
              onChange={form.setTotalDurationMin}
              min={15}
              max={480}
              step={5}
              format={minutes}
              className={stepperClass}
            />
          }
        />
        <ListRow
          title="Calentamiento"
          action={
            <Stepper
              label="Calentamiento"
              value={warmupMin}
              onChange={form.setWarmupMin}
              min={0}
              max={60}
              step={5}
              format={(n) => (n === 0 ? "No" : minutes(n))}
              className={stepperClass}
            />
          }
        />
        <SwitchRow
          title="Calentamiento incluido"
          supporting={
            warmupMin === 0
              ? "No hay calentamiento"
              : warmupIncludedInTotal
                ? `Ocupa los primeros ${warmupMin} de los ${minutes(totalDurationMin)}`
                : `Se suma aparte: ${minutes(warmupMin + totalDurationMin)} en total`
          }
          disabled={warmupMin === 0}
          checked={warmupIncludedInTotal ?? true}
          onCheckedChange={form.setWarmupIncluded}
        />
      </List>
    </ListSection>
  )
}
