/**
 * Cadastro aberto não existe. Quem não tem conta cai na página comercial.
 * Conta nova nasce só por convite do administrador (coberto em invite-lifecycle).
 */
import { test, expect } from "@playwright/test";

test("sem conta: login leva à página comercial e /signup não abre cadastro", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "Criar conta" })).toHaveCount(0);
  await page.getByRole("link", { name: "Não tem conta?" }).click();
  await expect(page).toHaveURL(/\/comercial$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Cliente novo no WhatsApp");
  await expect(page.getByRole("link", { name: "Falar no WhatsApp" }).first()).toBeVisible();
  await expect(page.getByText("comercial@moope.com.br").first()).toBeVisible();

  await page.goto("/signup");
  await expect(page).toHaveURL(/\/comercial$/);
  await expect(page.getByRole("button", { name: "Criar conta" })).toHaveCount(0);
});
