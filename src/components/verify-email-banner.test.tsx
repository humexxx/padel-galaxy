// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { VerifyEmailBanner } from "@/components/verify-email-banner"

const server = vi.hoisted(() => ({ verified: false, online: true }))
const user = vi.hoisted(() => ({
  email: "ana@example.com",
  emailVerified: false,
  providerData: [{ providerId: "password" }],
  reload: vi.fn(),
  getIdToken: vi.fn(),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn(), error: vi.fn() }))
const sendEmailVerification = vi.hoisted(() => vi.fn())

vi.mock("@/lib/firebase", () => ({ auth: { currentUser: user } }))
vi.mock("@/contexts/auth-context", () => ({ useAuth: () => ({ user }) }))
vi.mock("firebase/auth", () => ({ sendEmailVerification }))
vi.mock("sonner", () => ({ toast }))

const banner = () => screen.queryByRole("region", { name: "Verificá tu email" })

/** What the browser says when the app is back in front. */
async function comeBack() {
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"))
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  server.verified = false
  server.online = true
  user.emailVerified = false
  user.providerData = [{ providerId: "password" }]
  user.reload.mockImplementation(async () => {
    if (!server.online) throw new Error("auth/network-request-failed")
    user.emailVerified = server.verified
  })
})

describe("VerifyEmailBanner", () => {
  it("leaves alone who is verified, and who came with Google", () => {
    user.emailVerified = true
    const { unmount } = render(<VerifyEmailBanner />)
    expect(banner()).not.toBeInTheDocument()
    unmount()

    user.emailVerified = false
    user.providerData = [{ providerId: "google.com" }]
    render(<VerifyEmailBanner />)
    expect(banner()).not.toBeInTheDocument()
  })

  it("goes away by itself when the user comes back from opening the link", async () => {
    render(<VerifyEmailBanner />)
    expect(banner()).toBeInTheDocument()

    server.verified = true
    await comeBack()
    expect(banner()).not.toBeInTheDocument()
    // The new token is what links the pending invites.
    expect(user.getIdToken).toHaveBeenCalledWith(true)
    expect(toast.success).toHaveBeenCalledWith("Email verificado")
  })

  it("says nothing on the way back if there is no news", async () => {
    render(<VerifyEmailBanner />)
    await comeBack()
    server.online = false
    await comeBack()

    expect(user.reload).toHaveBeenCalledTimes(2)
    expect(banner()).toBeInTheDocument()
    expect(toast.info).not.toHaveBeenCalled()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("answers whoever asks for the check", async () => {
    render(<VerifyEmailBanner />)
    const check = () => userEvent.click(screen.getByRole("button", { name: "Ya lo verifiqué" }))

    await check()
    expect(toast.info).toHaveBeenCalledWith(expect.stringMatching(/Todavía no figura verificado/))

    server.online = false
    await check()
    expect(toast.error).toHaveBeenCalledWith("No se pudo comprobar. Probá de nuevo.")

    server.online = true
    server.verified = true
    await check()
    expect(toast.success).toHaveBeenCalledWith("Email verificado")
    expect(banner()).not.toBeInTheDocument()
  })

  it("resends the email, and explains when Firebase refuses", async () => {
    render(<VerifyEmailBanner />)
    const resend = () => userEvent.click(screen.getByRole("button", { name: "Reenviar email" }))

    await resend()
    expect(sendEmailVerification).toHaveBeenCalledWith(user, {
      url: `${window.location.origin}/pozos`,
    })
    expect(toast.success).toHaveBeenCalledWith("Te mandamos el link a ana@example.com")

    sendEmailVerification.mockRejectedValueOnce({ code: "auth/too-many-requests" })
    await resend()
    expect(toast.error).toHaveBeenLastCalledWith(expect.stringMatching(/Ya te mandamos varios/))

    sendEmailVerification.mockRejectedValueOnce(new Error("offline"))
    await resend()
    expect(toast.error).toHaveBeenLastCalledWith("No se pudo enviar el email")
  })
})
