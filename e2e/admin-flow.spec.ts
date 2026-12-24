import { test, expect, type Page } from "@playwright/test"

import { E2E_USERS } from "./global-setup"

const ADMIN = E2E_USERS.admin

async function signInAs(page: Page, email: string, password: string) {
  await page.goto("/login")
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel("Contraseña", { exact: true }).fill(password)
  await page.getByRole("button", { name: /^Ingresar$/i }).click()
  await page.waitForURL("**/pozos")
}

test.describe("Admin (superadmin) flow", () => {
  test.beforeEach(async ({ context }) => {
    // Each test starts with a clean session so we always go through /login.
    await context.clearCookies()
    await context.clearPermissions()
  })

  test("admin sees the Admin destination and can open the panel", async ({ page }) => {
    await signInAs(page, ADMIN.email, ADMIN.password)

    // Only superadmins get this one in the navigation.
    const adminLink = page.getByRole("link", { name: /^Admin$/ })
    await expect(adminLink).toBeVisible()
    await adminLink.click()
    await page.waitForURL("**/admin")

    await expect(page.getByRole("heading", { name: /^Admin$/, level: 1 })).toBeVisible()
    await expect(page.getByText(`${ADMIN.displayName} (vos)`)).toBeVisible()
  })

  test("a change in Settings is saved on its own", async ({ page }) => {
    await signInAs(page, ADMIN.email, ADMIN.password)

    // Open the user menu → Settings (validates the menu wiring along the way).
    await page.getByRole("button", { name: /Abrir menú de usuario/i }).click()
    // The app bar has a link with the same name.
    await page.getByRole("dialog").getByRole("link", { name: "Configuración" }).click()
    await page.waitForURL("**/settings")

    const drive = page.getByRole("radio", { name: "Drive (derecha)" })
    await drive.click()
    await expect(drive).toBeChecked()
    await expect(page.getByText("Cambios guardados")).toBeVisible()
  })

  test("deleting the account asks for its email first", async ({
    page,
  }) => {
    await signInAs(page, ADMIN.email, ADMIN.password)
    await page.goto("/settings")

    await page.getByRole("button", { name: /^Eliminar cuenta/i }).click()

    // Dialog confirm button is initially disabled (no email typed yet).
    const confirmButton = page.getByRole("button", {
      name: /Eliminar definitivamente/i,
    })
    await expect(confirmButton).toBeVisible()
    await expect(confirmButton).toBeDisabled()

    // Typing the wrong email leaves it disabled.
    const input = page.getByPlaceholder(ADMIN.email)
    await input.fill("not@right.test")
    await expect(confirmButton).toBeDisabled()

    // Typing the correct email enables the button — we DO NOT click it
    // (we don't want to destroy the seeded admin between specs).
    await input.fill(ADMIN.email)
    await expect(confirmButton).toBeEnabled()

    // Close the dialog by pressing Escape so subsequent tests get a clean view.
    await page.keyboard.press("Escape")
  })
})
