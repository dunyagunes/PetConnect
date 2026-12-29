import { chromium } from "playwright-core";
import axe from "axe-core";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

const baseURL = process.env.BASE_URL || "http://localhost:3000";
const executablePath =
  process.env.CHROME_PATH ||
  [
    "/usr/bin/chromium",
    "/usr/bin/google-chrome",
    chromium.executablePath(),
  ].find(existsSync);
assert(
  executablePath,
  "Chrome veya Chromium konumunu CHROME_PATH ile belirtin.",
);
const browser = await chromium.launch({ executablePath });
const pages = [
  "/",
  "/rehber",
  "/rehber/yeni-dostunla-ilk-gun",
  "/hakkimizda",
  "/giris",
  "/kayit",
  "/ilanlar/sahiplen",
  "/ilanlar/kayip",
  "/veterinerler",
  "/topluluk",
  "/gonulluluk",
];
const failures = [];
try {
  const page = await browser.newPage({
    baseURL,
    locale: "tr-TR",
    reducedMotion: "reduce",
  });
  page.on("pageerror", (error) => failures.push(error.message));
  for (const url of pages) {
    await page.setViewportSize({ width: 1440, height: 960 });
    const response = await page.goto(url);
    assert(response?.ok(), url);
    await page.locator("main h1").first().waitFor({ state: "attached" });
    await page.addScriptTag({ content: axe.source });
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    for (const width of [1440, 820, 390, 320]) {
      await page.setViewportSize({ width, height: 850 });
      if (width === 390)
        await page
          .getByRole("button", { name: "Açık ve koyu tema arasında geçiş yap" })
          .click();
      await page.waitForFunction(
        (isDark) =>
          document.documentElement.classList.contains("dark") === isDark,
        width <= 390,
      );
      if (
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        failures.push(url + " " + width + "px yatay taşma");
      if (width === 1440 || width === 390) {
        const issues = await page.evaluate(async () => {
          const { violations } = await window.axe.run(document, {
            runOnly: {
              type: "tag",
              values: [
                "wcag2a",
                "wcag2aa",
                "wcag21a",
                "wcag21aa",
                "best-practice",
              ],
            },
          });
          return violations.map(
            (v) => v.id + " " + v.nodes[0].target.join(" "),
          );
        });
        for (const issue of issues)
          failures.push(url + " " + width + "px " + issue);
      }
    }
    const theme = page.getByRole("button", {
      name: "Açık ve koyu tema arasında geçiş yap",
    });
    await theme.click();
    await page.waitForFunction(() =>
      document.documentElement.classList.contains("light"),
    );
    console.log(url);
  }
  await page.goto("/");
  await page.keyboard.press("Tab");
  assert(
    await page.locator(".skip-link:focus").count(),
    "İlk odak içeriğe geç bağlantısında olmalı.",
  );
  await page.keyboard.press("Enter");
  await page.locator("#icerik:focus").waitFor({ timeout: 3000 });
  const trigger = page.getByRole("button", { name: "Menüyü aç" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.locator("#site-menu").waitFor();
  await page.keyboard.press("Tab");
  assert(
    await page.locator("#site-menu a:focus").count(),
    "Menüye klavyeyle girilemedi.",
  );
  await page.keyboard.press("Escape");
  await page.locator("#site-menu").waitFor({ state: "hidden" });
  assert(
    await trigger.evaluate((el) => el === document.activeElement),
    "Menü kapandığında odak geri dönmedi.",
  );
  assert.deepEqual(failures, []);
  console.log(
    "Ekran genişliği, tema, klavye ve erişilebilirlik denetimleri geçti.",
  );
} finally {
  await browser.close();
}
