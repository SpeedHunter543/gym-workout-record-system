const { chromium } = require('playwright');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const uid = () => `${Date.now()}${Math.floor(Math.random() * 1e4)}`;

let browser;

/** One browser for the whole run; each test gets its own isolated context (atomic tests). */
async function launch() {
  browser = await chromium.launch();
}
async function close() {
  if (browser) await browser.close();
}
async function newPage(options = {}) {
  const context = await browser.newContext({ baseURL: BASE_URL, ...options });
  const page = await context.newPage();
  return { context, page };
}

/** Waits until the locator is visible and returns its text (as in the DOM, before CSS text-transform). */
async function visibleText(locator) {
  await locator.first().waitFor({ state: 'visible', timeout: 10000 });
  return (await locator.first().textContent()).trim();
}

async function registerViaUI(page, name = 'Test User') {
  const email = `e2e_${uid()}@test.com`;
  await page.goto('/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Passw0rd!');
  await page.getByLabel('Confirm password').fill('Passw0rd!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
  return { email, password: 'Passw0rd!' };
}

module.exports = { BASE_URL, uid, launch, close, newPage, visibleText, registerViaUI };
