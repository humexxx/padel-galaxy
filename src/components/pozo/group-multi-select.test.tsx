// @vitest-environment jsdom
import * as React from "react"
import { afterEach, beforeEach, describe, it, expect } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { GroupMultiSelect } from "./group-multi-select"
import { normalizeName } from "@/lib/players"
import type { GroupRecord } from "@/lib/groups"

function makeGroup(name: string): GroupRecord {
  return {
    id: `g-${name.toLowerCase().replace(/\s+/g, "-")}`,
    ownerId: "owner-1",
    name,
    nameLower: normalizeName(name),
    createdAt: 0,
    updatedAt: 0,
  }
}

const FEW: GroupRecord[] = ["Lunes", "Miércoles", "Viernes", "Sábado AM"].map(makeGroup)
const MANY: GroupRecord[] = [
  ...FEW,
  ...["Sábado PM", "Domingo", "Empresas", "Mixto", "Principiantes"].map(makeGroup),
]

/**
 * Controlled wrapper that surfaces the Set<string> value so assertions can
 * inspect it. Keeps the test focused on UX behavior rather than parent state.
 */
function Harness({
  groups = FEW,
  initial = new Set<string>(),
}: {
  groups?: GroupRecord[]
  initial?: Set<string>
}) {
  const [value, setValue] = React.useState<ReadonlySet<string>>(initial)
  return (
    <div>
      <GroupMultiSelect groups={groups} value={value} onChange={setValue} />
      <output data-testid="selected">
        {Array.from(value).sort().join(",") || "<empty>"}
      </output>
    </div>
  )
}

const chip = (name: string | RegExp) => screen.getByRole("button", { name })
const selected = () => screen.getByTestId("selected").textContent

describe("<GroupMultiSelect />", () => {
  it("starts in the 'all groups' state when no selection", () => {
    render(<Harness />)
    expect(chip("Grupo")).toBeVisible()
    expect(screen.queryByRole("button", { name: /Quitar/ })).toBeNull()
    expect(selected()).toBe("<empty>")
  })

  it("toggles a single group and says its name on the chip", async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(chip("Grupo"))
    await user.click(await screen.findByText("Lunes"))

    expect(chip("Grupo: Lunes")).toHaveTextContent("Lunes")
    expect(screen.getByRole("checkbox", { name: "Lunes" })).toBeChecked()
    expect(selected()).toBe("g-lunes")

    await user.click(screen.getByRole("checkbox", { name: "Lunes" }))
    expect(chip("Grupo")).toBeVisible()
    expect(selected()).toBe("<empty>")
  })

  it("supports multi-select; trigger label collapses to 'N grupos' once >1 picked", async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await user.click(chip("Grupo"))
    await user.click(await screen.findByText("Lunes"))
    // The list is still there to pick another one.
    await user.click(screen.getByRole("checkbox", { name: "Viernes" }))

    expect(chip("2 grupos")).toBeVisible()
    expect(selected()).toBe("g-lunes,g-viernes")

    await user.click(chip("Listo"))
    await waitFor(() => expect(screen.queryByRole("checkbox")).toBeNull())
    expect(selected()).toBe("g-lunes,g-viernes")
  })

  it("removes a single chip without affecting the rest", async () => {
    const user = userEvent.setup()
    render(<Harness initial={new Set(["g-lunes", "g-viernes"])} />)

    await user.click(chip("Quitar Lunes"))
    expect(selected()).toBe("g-viernes")
    // Now showing the single remaining name.
    expect(chip("Grupo: Viernes")).toBeVisible()
  })

  it("filters group rows by normalized search (accent + case insensitive)", async () => {
    const user = userEvent.setup()
    render(<Harness groups={MANY} />)
    await user.click(chip("Grupo"))

    // Type "miercoles" (no accent) — should still match "Miércoles".
    await user.type(await screen.findByPlaceholderText(/Buscar grupo/i), "MIERCOLES")

    const list = screen.getByRole("list", { name: "Grupos" })
    expect(within(list).getByText("Miércoles")).toBeVisible()
    expect(within(list).queryByText("Lunes")).toBeNull()
    expect(within(list).queryByText("Viernes")).toBeNull()
  })

  it("shows an empty state when no group matches, and starts over next time", async () => {
    const user = userEvent.setup()
    render(<Harness groups={MANY} />)
    await user.click(chip("Grupo"))
    await user.type(await screen.findByPlaceholderText(/Buscar grupo/i), "zzzzz")
    expect(await screen.findByText("Ningún grupo coincide")).toBeVisible()

    await user.click(chip("Listo"))
    await waitFor(() => expect(screen.queryByText("Ningún grupo coincide")).toBeNull())
    await user.click(chip("Grupo"))
    expect(await screen.findAllByRole("checkbox")).toHaveLength(MANY.length)
  })

  it("only offers to search when there are many to go through", async () => {
    const user = userEvent.setup()
    render(<Harness groups={FEW} />)
    await user.click(chip("Grupo"))
    const list = await screen.findByRole("dialog", { name: "Grupo" })
    expect(within(list).getAllByRole("checkbox")).toHaveLength(FEW.length)
    expect(screen.queryByPlaceholderText(/Buscar grupo/i)).toBeNull()
  })

  it("exposes a 'Borrar selección' action that wipes the Set back to empty", async () => {
    const user = userEvent.setup()
    render(<Harness initial={new Set(["g-lunes", "g-viernes"])} />)

    await user.click(chip("2 grupos"))
    await user.click(await screen.findByRole("button", { name: "Borrar selección" }))

    // Back to "all groups" state + popover auto-closed.
    expect(chip("Grupo")).toBeVisible()
    expect(selected()).toBe("<empty>")
    await waitFor(() => expect(screen.queryByRole("checkbox")).toBeNull())
  })

  describe("on a phone", () => {
    const originalMatchMedia = window.matchMedia

    beforeEach(() => {
      window.matchMedia = ((query: string) => ({
        matches: query === "(max-width: 39.99rem)",
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      })) as unknown as typeof window.matchMedia
    })

    afterEach(() => {
      window.matchMedia = originalMatchMedia
    })

    it("opens as a titled sheet and works the same", async () => {
      const user = userEvent.setup()
      render(<Harness />)

      await user.click(chip("Grupo"))
      const sheet = await screen.findByRole("dialog", { name: "Grupo" })
      await user.click(within(sheet).getByText("Lunes"))
      await user.click(within(sheet).getByText("Viernes"))
      await user.click(within(sheet).getByRole("button", { name: "Listo" }))

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(chip("2 grupos")).toBeVisible()
      expect(selected()).toBe("g-lunes,g-viernes")
    })
  })
})
