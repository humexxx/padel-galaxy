// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Button } from "@/components/ui/button"
import { FilterChip } from "@/components/ui/chip"
import { ChoiceButtons } from "@/components/ui/choice-buttons"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

afterEach(cleanup)

const CONNECTED = "group-data-[variant=connected]/tabs-list:"

function choices(onChange = vi.fn()) {
  render(
    <ChoiceButtons
      label="Modo"
      value="a"
      options={[
        { value: "a", label: "Americano" },
        { value: "b", label: "Por parejas" },
      ]}
      onChange={onChange}
    />,
  )
  return onChange
}

function tabs() {
  render(
    <Tabs defaultValue="games">
      <TabsList variant="connected">
        <TabsTrigger value="games">Games</TabsTrigger>
        <TabsTrigger value="points">Puntos</TabsTrigger>
      </TabsList>
    </Tabs>,
  )
}

describe("what a filled control shows when it is pressed", () => {
  it.each(["secondary", "destructive", "destructive-tonal"] as const)("%s button", (variant) => {
    render(<Button variant={variant}>Guardar</Button>)
    const { className } = screen.getByRole("button")
    expect(className).toContain("state-layer")
    expect(className).not.toMatch(/(^|\s)hover:bg-/)
  })

  it("a selected chip", () => {
    render(<FilterChip selected>Este mes</FilterChip>)
    expect(screen.getByRole("button", { pressed: true }).className).toContain("state-layer")
  })

  it("connected buttons, of both kinds", () => {
    choices()
    tabs()
    for (const el of screen.getAllByRole("radio")) expect(el.className).toContain("state-layer")
    for (const el of screen.getAllByRole("tab")) {
      expect(el.className).toContain(`${CONNECTED}state-layer`)
    }
  })
})

describe("buttons under a thumb", () => {
  it.each([
    ["default", "pointer-coarse:h-12"],
    ["icon", "pointer-coarse:size-12"],
  ] as const)("%s keeps 48 px on wide touch screens", (size, expected) => {
    render(<Button size={size}>+</Button>)
    expect(screen.getByRole("button").className.split(" ")).toContain(expected)
  })
})

describe("connected buttons with large text", () => {
  it("wrap to another row instead of shrinking under their labels", () => {
    choices()
    tabs()
    expect(screen.getByRole("radiogroup").className).toContain("flex-wrap")
    for (const el of screen.getAllByRole("radio")) expect(el.className).toContain("min-w-fit")
    expect(screen.getByRole("tablist").className).toContain("flex-wrap")
    for (const el of screen.getAllByRole("tab")) {
      expect(el.className).toContain(`${CONNECTED}min-w-fit`)
    }
  })

  it("still choose", () => {
    const onChange = choices()
    screen.getByRole("radio", { name: "Por parejas" }).click()
    expect(onChange).toHaveBeenCalledWith("b")
  })
})
