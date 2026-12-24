// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"

vi.mock("firebase/auth", () => ({ deleteUser: vi.fn() }))
vi.mock("@/contexts/auth-context", () => ({ useAuth: () => ({ user: null }) }))
vi.mock("@/lib/user-profile", () => ({ deleteUserProfile: vi.fn() }))

import { DeleteAccountDialog } from "./delete-account-dialog"

it("says when the email isn't the account's, once the field is left", async () => {
  const user = userEvent.setup()
  render(
    <DeleteAccountDialog
      open
      onOpenChange={() => undefined}
      email="jason@example.com"
      onAfterDelete={async () => undefined}
      onRequiresRecentLogin={async () => undefined}
    />,
  )
  const field = screen.getByLabelText("Tu email")
  const remove = screen.getByRole("button", { name: "Eliminar definitivamente" })

  await user.type(field, "jasn@example.com")
  expect(screen.queryByRole("alert")).toBeNull()
  await user.tab()
  expect(screen.getByRole("alert")).toHaveTextContent("No coincide con jason@example.com")
  expect(field).toBeInvalid()
  expect(remove).toBeDisabled()

  await user.clear(field)
  expect(screen.queryByRole("alert")).toBeNull()
  await user.type(field, "jasn@example.com{Enter}")
  expect(screen.getByRole("alert")).toBeVisible()

  await user.clear(field)
  await user.type(field, "jason@example.com{Enter}")
  expect(screen.queryByRole("alert")).toBeNull()
  expect(remove).toBeEnabled()
})
