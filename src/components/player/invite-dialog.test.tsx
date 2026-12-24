// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FirebaseError } from "firebase/app"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { auth, sendPlayerInvite, toast } = vi.hoisted(() => ({
  auth: { user: { uid: "owner-1", displayName: "Jime", email: "jime@example.com" } },
  sendPlayerInvite: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}))

vi.mock("@/contexts/auth-context", () => ({ useAuth: () => auth }))
vi.mock("@/lib/invites", () => ({ sendPlayerInvite }))
vi.mock("sonner", () => ({ toast }))

import { InviteDialog } from "./invite-dialog"
import type { PlayerRecord } from "@/lib/players"

const LUCIA: PlayerRecord = {
  id: "pl-1",
  ownerId: "owner-1",
  name: "Lucía Gómez",
  nameLower: "lucia gomez",
  linkedUid: null,
  invitedEmail: null,
  invitedAt: null,
  createdAt: 0,
  updatedAt: 0,
}
const INVITED = { ...LUCIA, invitedEmail: "lucia@example.com", invitedAt: 1 }

const email = () => screen.getByRole("textbox", { name: "Email" })
const button = (name: string) => screen.getByRole("button", { name })

async function openDialog(player: PlayerRecord) {
  const user = userEvent.setup()
  const view = render(<InviteDialog player={player} />)
  await user.click(button(player.invitedAt === null ? "Invitar" : "Reenviar invitación"))
  await screen.findByRole("dialog")
  return { user, ...view }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => undefined)
  sendPlayerInvite.mockResolvedValue(undefined)
  auth.user.displayName = "Jime"
})

describe("<InviteDialog />", () => {
  it("sends the invitation in the organizer's name and closes", async () => {
    const { user } = await openDialog(LUCIA)
    expect(screen.getByRole("dialog", { name: "Invitar a Lucía Gómez" })).toBeVisible()

    await user.type(email(), "lucia@example.com{Enter}")

    expect(sendPlayerInvite).toHaveBeenCalledExactlyOnceWith({
      player: LUCIA,
      email: "lucia@example.com",
      ownerName: "Jime",
      appUrl: window.location.origin,
    })
    expect(toast.success).toHaveBeenCalledExactlyOnceWith("Invitación enviada")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("can be cancelled", async () => {
    const { user } = await openDialog(LUCIA)
    await user.click(button("Cancelar"))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(sendPlayerInvite).not.toHaveBeenCalled()
  })

  it("signs with the email when the organizer has no name", async () => {
    auth.user.displayName = ""
    const { user } = await openDialog(LUCIA)
    await user.type(email(), "lucia@example.com{Enter}")
    expect(sendPlayerInvite).toHaveBeenCalledWith(
      expect.objectContaining({ ownerName: "jime@example.com" }),
    )
  })

  it("sends it again to the same email, which is already there", async () => {
    const { user } = await openDialog(INVITED)
    expect(screen.getByRole("dialog", { name: "Reenviar invitación" })).toBeVisible()
    expect(email()).toHaveValue("lucia@example.com")

    await user.click(button("Reenviar"))
    expect(sendPlayerInvite).toHaveBeenCalledWith(
      expect.objectContaining({ player: INVITED, email: "lucia@example.com" }),
    )
    expect(toast.success).toHaveBeenCalledExactlyOnceWith("Invitación reenviada")
  })

  it("starts on the field and gives the focus back to the button", async () => {
    const { user } = await openDialog(LUCIA)
    expect(email()).toHaveFocus()
    await user.keyboard("{Escape}")
    await waitFor(() => expect(button("Invitar")).toHaveFocus())
  })

  it("explains what's wrong with the email instead of sending", async () => {
    const { user } = await openDialog(LUCIA)

    await user.click(button("Enviar"))
    expect(screen.getByRole("alert")).toHaveTextContent("Escribí el email")
    expect(email()).toHaveFocus()

    await user.type(email(), "lucia@")
    expect(screen.queryByRole("alert")).toBeNull()
    await user.click(button("Enviar"))
    expect(screen.getByRole("alert")).toHaveTextContent("Revisá el email, parece incompleto")
    expect(email()).toBeInvalid()
    expect(sendPlayerInvite).not.toHaveBeenCalled()
  })

  it("forgets the mistake, not the email, when it's opened again", async () => {
    const { user } = await openDialog(LUCIA)
    await user.type(email(), "lucia@{Enter}")
    expect(screen.getByRole("alert")).toBeVisible()
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())

    await user.click(button("Invitar"))
    expect(await screen.findByRole("textbox", { name: "Email" })).toHaveValue("lucia@")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("says so in the dialog when it fails, ready to try again", async () => {
    sendPlayerInvite.mockRejectedValueOnce(new Error("Iniciá sesión para enviar invitaciones"))
    const { user } = await openDialog(LUCIA)
    await user.type(email(), "lucia@example.com{Enter}")

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Iniciá sesión para enviar invitaciones",
    )
    expect(toast.error).not.toHaveBeenCalled()
    expect(email()).toHaveValue("lucia@example.com")
    expect(email()).toHaveFocus()

    await user.click(button("Enviar"))
    expect(sendPlayerInvite).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("doesn't show Firebase's own messages, written for developers", async () => {
    sendPlayerInvite.mockRejectedValue(
      new FirebaseError("permission-denied", "Missing or insufficient permissions."),
    )
    const { user } = await openDialog(LUCIA)
    await user.type(email(), "lucia@example.com{Enter}")
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo enviar. Probá de nuevo",
    )
  })

  it("still says it failed when they didn't wait", async () => {
    let fail = (_: Error) => {}
    sendPlayerInvite.mockReturnValue(new Promise<void>((_, reject) => (fail = reject)))
    const { user } = await openDialog(LUCIA)
    await user.type(email(), "lucia@example.com{Enter}")
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())

    fail(new Error("offline"))
    await waitFor(() => expect(toast.error).toHaveBeenCalledExactlyOnceWith("offline"))
  })

  it("can't be sent twice while it's on its way", async () => {
    let finish = () => {}
    sendPlayerInvite.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)))
    const { user } = await openDialog(INVITED)

    await user.type(email(), "{Enter}{Enter}")
    expect(screen.getByRole("button", { name: /Enviando/ })).toBeDisabled()
    expect(email()).toHaveAttribute("readonly")
    expect(sendPlayerInvite).toHaveBeenCalledTimes(1)

    finish()
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  // The player is marked as invited a moment before the dialog closes.
  it("doesn't turn into the other dialog on its way out", async () => {
    sendPlayerInvite.mockReturnValue(new Promise<void>(() => {}))
    const { user, rerender } = await openDialog(LUCIA)
    await user.type(email(), "lucia@example.com{Enter}")
    rerender(<InviteDialog player={INVITED} />)

    const dialog = screen.getByRole("dialog", { name: "Invitar a Lucía Gómez" })
    expect(within(dialog).queryByText(/Reenviar/)).toBeNull()
  })
})
