// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ResponsiveConfirm } from "./responsive-confirm"
import { ResponsiveDialog } from "./responsive-dialog"

const originalMatchMedia = window.matchMedia

function mockScreen(phone: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: phone && query === "(max-width: 39.99rem)",
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
})

const base = { open: true, onOpenChange: () => undefined, title: "Agendar clase", children: "campos" }
// The dialog's focus guards are buttons to a query by role.
const buttons = () =>
  [...document.querySelectorAll("button")].map((b) => b.ariaLabel || b.textContent)
const close = () => screen.queryByRole("button", { name: "Cerrar" })

describe("ResponsiveDialog", () => {
  it("has one way out on a wide screen: the footer's Cancelar, or else the ×", () => {
    mockScreen(false)
    const { rerender } = render(<ResponsiveDialog {...base} footer={<button>Guardar</button>} />)
    expect(close()).toBeNull()
    rerender(<ResponsiveDialog {...base} />)
    expect(close()).not.toBeNull()
    rerender(<ResponsiveDialog {...base} closeButton footer={<button>Listo</button>} />)
    expect(close()).not.toBeNull()
  })

  it("fills a phone, with the × before the title and the footer kept", () => {
    mockScreen(true)
    const onOpenChange = vi.fn()
    render(
      <ResponsiveDialog
        {...base}
        fullScreen
        onOpenChange={onOpenChange}
        headerActions={<button>Editar</button>}
        footer={<button>Guardar</button>}
      />,
    )
    expect(screen.getByRole("dialog", { name: "Agendar clase" })).toHaveAttribute(
      "data-slot",
      "full-screen-content",
    )
    const title = screen.getByRole("heading", { name: "Agendar clase" })
    expect(close()!.compareDocumentPosition(title)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(buttons()).toEqual([
      "Cerrar",
      "Editar",
      "Guardar",
    ])
    fireEvent.click(close()!)
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
  })
})

describe("ResponsiveDialog in full screen", () => {
  it("takes the focus itself and not on its ×", async () => {
    mockScreen(true)
    render(<ResponsiveDialog {...base} fullScreen />)
    await waitFor(() => expect(screen.getByRole("dialog")).toHaveFocus())
  })

  it("leaves it in a field that asks for it", async () => {
    mockScreen(true)
    render(
      <ResponsiveDialog {...base} fullScreen>
        <input autoFocus aria-label="Nombre" />
      </ResponsiveDialog>,
    )
    await new Promise((done) => setTimeout(done, 50))
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveFocus()
  })
})

describe("ResponsiveConfirm", () => {
  const remove = { label: "Eliminar", destructive: true, onSelect: () => undefined }
  const slot = () => screen.getByRole("dialog").dataset.slot

  it.each([true, false])("is a dialog with two buttons for yes or no (phone: %s)", (phone) => {
    mockScreen(phone)
    render(<ResponsiveConfirm {...base} actions={[remove]} />)
    expect(slot()).toBe("dialog-content")
    expect(buttons()).toEqual(["Cancelar", "Eliminar"])
  })

  it("is a sheet on a phone when there's more to choose from", () => {
    mockScreen(true)
    render(
      <ResponsiveConfirm {...base} actions={[remove, { label: "Solo esta", onSelect: () => undefined }]} />,
    )
    expect(slot()).toBe("sheet-content")
  })
})
