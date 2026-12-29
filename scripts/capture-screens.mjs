import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const outDir = process.env.SCREENSHOT_DIR || "/opt/cursor/artifacts";
const appUrl = process.env.APP_URL || "http://127.0.0.1:4173";
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

async function shot(name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(outDir, name), fullPage: false });
}

await page.goto(appUrl, { waitUntil: "networkidle" });
await page.waitForSelector("[data-screen=connect]", { timeout: 10000 });
await shot(process.env.SHOT_PREFIX ? `${process.env.SHOT_PREFIX}connect.png` : "connect_screen.png");

await page.keyboard.press("Enter");
await page.keyboard.type("http://127.0.0.1:8096");
await page.keyboard.press("ArrowDown");
await page.keyboard.press("Enter");
await page.waitForSelector("[data-screen=login]", { timeout: 10000 });
await shot(process.env.SHOT_PREFIX ? `${process.env.SHOT_PREFIX}login.png` : "login_screen.png");

await page.keyboard.press("Enter");
await page.waitForTimeout(200);
await page.keyboard.type("demo");
await page.keyboard.press("Enter");
await page.waitForSelector("[data-screen=home]", { timeout: 10000 });
await page.waitForTimeout(800);
await shot(process.env.SHOT_PREFIX ? `${process.env.SHOT_PREFIX}home.png` : "home_screen.png");

await page.keyboard.press("Enter");
await page.waitForSelector("[data-screen=details]", { timeout: 10000 });
await shot(process.env.SHOT_PREFIX ? `${process.env.SHOT_PREFIX}details.png` : "details_screen.png");

await page.keyboard.press("Enter");
await page.waitForSelector("[data-screen=player]", { timeout: 10000 });
await page.waitForTimeout(1200);
await shot(process.env.SHOT_PREFIX ? `${process.env.SHOT_PREFIX}player.png` : "player_screen.png");

await browser.close();
console.log(`Wrote screenshots to ${outDir}`);
