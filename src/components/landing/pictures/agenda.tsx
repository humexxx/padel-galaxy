const DAYS = [
  {
    weekday: "mar",
    day: 16,
    classes: [
      { names: "Flor y Sofi", when: "18:00 a 19:00 · Clase 2 de 5" },
      { names: "Agus Romero", when: "19:00 a 20:00" },
    ],
  },
  {
    weekday: "jue",
    day: 18,
    classes: [{ names: "Martín, Juan, Caro y Lucía", when: "20:00 a 21:00 · Clase 1 de 3" }],
  },
]

/** Two days of the class agenda. */
export function AgendaPicture() {
  return (
    <div className="mx-auto max-w-md space-y-5 text-foreground">
      <p className="text-[1.375rem] leading-7">Diciembre</p>
      {DAYS.map(({ weekday, day, classes }) => (
        <div key={day} className="flex gap-3">
          <div className="flex w-12 shrink-0 flex-col items-center">
            <span className="text-xs leading-4 font-medium text-muted-foreground">{weekday}</span>
            <span className="flex size-10 items-center justify-center text-[1.375rem] tabular-nums">
              {day}
            </span>
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            {classes.map(({ names, when }) => (
              <div
                key={names}
                className="rounded-2xl bg-secondary px-4 py-3 text-secondary-foreground"
              >
                <p className="truncate text-base leading-6 font-medium">{names}</p>
                <p className="truncate text-sm leading-5 tabular-nums">{when}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
