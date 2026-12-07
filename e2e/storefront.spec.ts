import { expect, test } from "@playwright/test";

test.describe("storefront", () => {
  test("home page renders the hero and featured edit", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /explore the collection/i })).toBeVisible();
    await expect(page.getByText(/MAHANDI/i).first()).toBeVisible();
  });

  test("shop lists devices and filters by brand", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByRole("heading", { name: /flagships, verified/i })).toBeVisible();
    await page.getByRole("button", { name: "Samsung", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: /Galaxy S25 Ultra/i }).first()).toBeVisible();
  });

  test("product page shows configuration controls", async ({ page }) => {
    await page.goto("/product/iphone-18-pro-max");
    await expect(page.getByRole("heading", { name: "iPhone 18 Pro Max" })).toBeVisible();
    await expect(page.getByRole("button", { name: "256GB" })).toBeVisible();
    await expect(page.getByRole("button", { name: /add to bag/i })).toBeVisible();
  });

  test("currency selector changes the displayed currency", async ({ page }) => {
    await page.goto("/shop");
    await page.getByRole("combobox", { name: /change delivery country/i }).click();
    await page.getByRole("option", { name: /Uganda/i }).click();
    await expect(page.getByText("UGX").first()).toBeVisible();
  });

  test("trade-in wizard produces an estimate", async ({ page }) => {
    await page.goto("/trade-in");
    await expect(page.getByText(/live estimate/i)).toBeVisible();
    await expect(page.getByText(/indicative credit/i).first()).toBeVisible();
  });

  test("installment calculator shows a monthly amount", async ({ page }) => {
    await page.goto("/installments");
    await expect(page.getByText(/per month|\/ month/i).first()).toBeVisible();
  });

  test("trust centre confirms verification workflow", async ({ page }) => {
    await page.goto("/trust");
    await expect(page.getByText(/IMEI verification/i).first()).toBeVisible();
  });
});

test.describe("assisted checkout", () => {
  test("creates an order intent and exposes WhatsApp plus call actions", async ({ page }) => {
    await page.goto("/product/iphone-16");
    await page.getByRole("button", { name: /add to bag/i }).click();
    await page.goto("/cart");

    await page.getByRole("button", { name: /continue to details/i }).click();
    await page.getByLabel("Full name").fill("Amina Test");
    await page.getByLabel("WhatsApp number").fill("+254142508046");
    await page.getByRole("button", { name: /reserve order/i }).click();

    await expect(page.getByText(/MTS-ORD-/)).toBeVisible({ timeout: 20_000 });
    const whatsapp = page.getByRole("link", { name: /send on whatsapp/i });
    await expect(whatsapp).toBeVisible();
    await expect(whatsapp).toHaveAttribute("href", /wa\.me\/254142508046/);
    await expect(page.getByRole("link", { name: /call to confirm/i })).toHaveAttribute("href", "tel:+254142508046");
  });
});

test.describe("auth and admin protection", () => {
  test("account area redirects signed-out visitors to sign in", async ({ page }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login/);
  });

  test("admin command centre is protected", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);
  });

  test("login page offers email and Google sign-in", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByRole("button", { name: /continue with google/i })).toBeVisible();
  });
});