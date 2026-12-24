// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { describe, expect, it, vi } from "vitest"

import { List, ListRow, RadioList, SwitchRow } from "@/components/ui/list"

describe("SwitchRow", () => {
  function setup(checked = false) {
    const onCheckedChange = vi.fn()
    render(
      <List>
        <SwitchRow
          title="Ronda final"
          supporting="1° contra 2°"
          checked={checked}
          onCheckedChange={onCheckedChange}
        />
      </List>,
    )
    return onCheckedChange
  }

  it("flips once from anywhere in the row", () => {
    const onCheckedChange = setup()
    fireEvent.click(screen.getByText("1° contra 2°"))
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(onCheckedChange.mock.calls[0][0]).toBe(true)
  })

  it("flips once from the switch itself", () => {
    const onCheckedChange = setup(true)
    fireEvent.click(screen.getByRole("switch", { name: "Ronda final" }))
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(onCheckedChange.mock.calls[0][0]).toBe(false)
  })

  it("is described by its supporting text", () => {
    setup()
    expect(screen.getByRole("switch").getAttribute("aria-describedby")).toBe(
      screen.getByText("1° contra 2°").id,
    )
  })
})

describe("RadioList", () => {
  it("picks an option from anywhere in its row", () => {
    const onChange = vi.fn()
    render(
      <RadioList
        label="Modo"
        value="americano"
        onChange={onChange}
        options={[
          { value: "americano", title: "Americano", supporting: "Rotan las parejas" },
          { value: "parejas", title: "Parejas fijas" },
        ]}
      />,
    )
    expect(screen.getByRole("radiogroup", { name: "Modo" })).toBeTruthy()
    expect(screen.getByRole("radio", { name: "Americano" }).getAttribute("aria-checked")).toBe("true")
    fireEvent.click(screen.getByText("Parejas fijas"))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith("parejas")
  })
})

describe("ListRow", () => {
  it("keeps its action out of the link", () => {
    render(
      <MemoryRouter>
        <List>
          <ListRow title="Pozo del martes" to="/pozos/1" action={<button>Más opciones</button>} />
        </List>
      </MemoryRouter>,
    )
    const link = screen.getByRole("link", { name: "Pozo del martes" })
    expect(link.contains(screen.getByRole("button", { name: "Más opciones" }))).toBe(false)
  })
})
