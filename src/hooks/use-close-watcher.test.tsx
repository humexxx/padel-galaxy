// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const PHONE = "Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/140 Mobile"
const DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140"

let watchers: FakeCloseWatcher[] = []

/** As in Chromium: the last one gets the event, and each works only once. */
class FakeCloseWatcher extends EventTarget {
  onclose: (() => void) | null = null
  constructor() {
    super()
    watchers.push(this)
  }
  destroy() {
    watchers = watchers.filter((w) => w !== this)
  }
}

function back() {
  const top = watchers.at(-1)
  if (!top) throw new Error("Back would leave the page")
  act(() => {
    top.destroy()
    top.onclose?.()
    top.dispatchEvent(new Event("close"))
  })
}

/** The browser is only looked at when the module loads. */
async function load(userAgent: string) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent)
  vi.resetModules()
  return {
    ...(await import("@/components/ui/dialog")),
    ...(await import("@/components/ui/sheet")),
    ...(await import("@/components/ui/dropdown-menu")),
    ...(await import("@/components/ui/popover")),
    ...(await import("@/components/shell/navigation-drawer")),
  }
}

beforeEach(() => {
  watchers = []
  vi.stubGlobal("CloseWatcher", FakeCloseWatcher)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("Android's back", () => {
  it.each(["DialogContent", "FullScreenContent"] as const)("closes %s", async (name) => {
    const ui = await load(PHONE)
    const Content = ui[name]
    const onOpenChange = vi.fn()
    render(
      <ui.Dialog open onOpenChange={onOpenChange}>
        <Content>
          <ui.DialogTitle>Agendar clase</ui.DialogTitle>
        </Content>
      </ui.Dialog>,
    )
    expect(watchers).toHaveLength(1)
    back()
    expect(onOpenChange).toHaveBeenCalledOnce()
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
  })

  it("closes only the dialog on top", async () => {
    const ui = await load(PHONE)
    const closeForm = vi.fn()
    const closeQuestion = vi.fn()
    const page = (asking: boolean) => (
      <ui.Dialog open onOpenChange={closeForm}>
        <ui.FullScreenContent>
          <ui.DialogTitle>Agendar clase</ui.DialogTitle>
          <ui.Dialog open={asking} onOpenChange={closeQuestion}>
            <ui.DialogContent>
              <ui.DialogTitle>¿Descartar?</ui.DialogTitle>
            </ui.DialogContent>
          </ui.Dialog>
        </ui.FullScreenContent>
      </ui.Dialog>
    )
    const { rerender } = render(page(false))
    rerender(page(true))
    back()
    expect(closeQuestion).toHaveBeenCalledOnce()
    expect(closeForm).not.toHaveBeenCalled()
  })

  it("closes a menu", async () => {
    const ui = await load(PHONE)
    render(
      <ui.DropdownMenu>
        <ui.DropdownMenuTrigger>Más opciones</ui.DropdownMenuTrigger>
        <ui.DropdownMenuContent>
          <ui.DropdownMenuItem>Eliminar</ui.DropdownMenuItem>
        </ui.DropdownMenuContent>
      </ui.DropdownMenu>,
    )
    expect(watchers).toHaveLength(0)
    fireEvent.click(screen.getByRole("button", { name: "Más opciones" }))
    await screen.findByRole("menuitem", { name: "Eliminar" })
    back()
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
    expect(watchers).toHaveLength(0)
  })

  it("closes a popover and leaves the form under it", async () => {
    const ui = await load(PHONE)
    const closeForm = vi.fn()
    render(
      <ui.Dialog open onOpenChange={closeForm}>
        <ui.FullScreenContent>
          <ui.DialogTitle>Agendar clase</ui.DialogTitle>
          <ui.Popover>
            <ui.PopoverTrigger>Hora</ui.PopoverTrigger>
            <ui.PopoverContent>18:00</ui.PopoverContent>
          </ui.Popover>
        </ui.FullScreenContent>
      </ui.Dialog>,
    )
    fireEvent.click(screen.getByRole("button", { name: "Hora" }))
    await screen.findByText("18:00")
    expect(watchers).toHaveLength(2)
    back()
    await waitFor(() => expect(screen.queryByText("18:00")).toBeNull())
    expect(closeForm).not.toHaveBeenCalled()
  })

  it("closes the navigation drawer", async () => {
    const ui = await load(PHONE)
    const onOpenChange = vi.fn()
    render(
      <MemoryRouter>
        <ui.NavigationDrawer
          open
          onOpenChange={onOpenChange}
          items={[]}
          onReselect={() => undefined}
          content={{ current: null }}
        />
      </MemoryRouter>,
    )
    back()
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
  })

  it("isn't asked for elsewhere, where Escape would reach two layers", async () => {
    const ui = await load(DESKTOP)
    render(
      <ui.Dialog open>
        <ui.DialogContent>
          <ui.DialogTitle>Agendar clase</ui.DialogTitle>
        </ui.DialogContent>
      </ui.Dialog>,
    )
    expect(watchers).toHaveLength(0)
  })
})
