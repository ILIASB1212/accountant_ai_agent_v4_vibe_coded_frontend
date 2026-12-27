import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"

test("static landing keeps the story, live example and all three entry paths", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Le chiffre, éclairé."
  )
  await expect(page.locator("canvas")).toHaveCount(0)
  await page.getByRole("button", { name: "Étape suivante" }).click()
  await expect(page.locator("main")).toHaveAttribute("data-stop-index", "1")
  await page.getByRole("button", { name: "Déposer un poids" }).click()
  await expect(page.getByText(/Écart.*100\s+MAD/)).toBeVisible()
  await page.getByRole("button", { name: "Rééquilibrer" }).click()
  await expect(page.getByText(/Écart.*0\s+MAD/)).toBeVisible()
  const access = page.locator("#acces")
  await expect(
    access.getByRole("link", { name: /Créer mon cabinet/ })
  ).toHaveAttribute("href", "/signup")
  await expect(
    access.getByRole("link", { name: /Rejoindre avec un code/ })
  ).toHaveAttribute("href", "/signup?intent=join")
  await expect(
    access.getByRole("link", { name: /Se connecter/ })
  ).toHaveAttribute("href", "/workspace")
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze()
  expect(results.violations).toEqual([])
})

test("mobile menu switches to Arabic, keeps navigation usable and avoids overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/")
  await page.getByRole("button", { name: "Ouvrir le menu" }).click()
  await page.getByRole("combobox", { name: "Langue" }).selectOption("ar")
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("button", { name: "فتح القائمة" })).toBeFocused()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "الأرقام بوضوح."
  )
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(390)
})

test("WebGL is optional and arrow or Space navigation retains native scrolling", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = new Proxy(
      HTMLCanvasElement.prototype.getContext,
      {
        apply(target, canvas, args) {
          return typeof args[0] === "string" && args[0].startsWith("webgl")
            ? null
            : Reflect.apply(target, canvas, args)
        },
      }
    )
  })
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await expect(page.locator("main")).toHaveAttribute("data-animated", "false")
  await page.keyboard.press("ArrowDown")
  await expect(page.locator("main")).toHaveAttribute("data-stop-index", "1")
  await page.keyboard.press("Space")
  await expect(page.locator("main")).toHaveAttribute("data-stop-index", "2")
})
