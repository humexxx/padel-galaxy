import { test, expect, type Browser } from "@playwright/test"

import { E2E_USERS, type SeededUser } from "./global-setup"

const { organizer, twin, twinOld } = E2E_USERS

async function signIn(browser: Browser, { email, password }: SeededUser) {
  const page = await (await browser.newContext()).newPage()
  await page.goto("/login")
  await page.getByLabel(/email/i).fill(email)
  await page.getByLabel("Contraseña", { exact: true }).fill(password)
  await page.getByRole("button", { name: /^Ingresar$/i }).click()
  await page.waitForURL("**/pozos")
  return page
}

// The rules of the emulator are the real ones, so this also proves that an
// organizer may write everything that joining two accounts takes.
test("someone who signed up twice ends up with one account", async ({ browser }) => {
  const old = await signIn(browser, twinOld)
  await expect(old.getByText("Pozo de la gemela")).toBeVisible()

  const admin = await signIn(browser, organizer)
  await admin.goto("/jugadores/e2e-twin")
  await admin.getByRole("button", { name: "Más opciones" }).click()
  await admin.getByRole("menuitem", { name: "Unir con otro jugador" }).click()
  await admin.getByRole("option", { name: /Gemela Vieja/ }).click()
  await admin.getByRole("radio", { name: twin.email }).click()
  await admin.getByRole("button", { name: "Continuar" }).click()
  await admin.getByRole("button", { name: "Unir", exact: true }).click()
  await expect(admin.getByText("Gemela Vieja se unió con Gemela Nueva")).toBeVisible()

  // The phone that had the old one open finds out by itself.
  const joined = old.getByRole("heading", { name: "Esta cuenta se unió con otra tuya" })
  await expect(joined).toBeVisible()
  await expect(old.getByText(/g•••@padel\.test/)).toBeVisible()
  // Signing in again must not give it a new player.
  const again = await signIn(browser, twinOld)
  await expect(again.getByRole("heading", { name: "Esta cuenta se unió con otra tuya" })).toBeVisible()
  await again.getByRole("button", { name: "Entrar con la otra cuenta" }).click()
  await again.waitForURL("**/login**")

  const kept = await signIn(browser, twin)
  await expect(kept.getByText("Pozo de la gemela")).toBeVisible()

  await admin.goto("/jugadores/e2e-twinOld")
  await admin.waitForURL("**/jugadores/e2e-twin")
  await admin.goto("/jugadores")
  await expect(admin.getByText("Gemela Nueva")).toBeVisible()
  await expect(admin.getByText("Gemela Vieja")).toHaveCount(0)
})
