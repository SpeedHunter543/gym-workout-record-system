const { expect } = require('@playwright/test');

const uid = () => `${Date.now()}${Math.floor(Math.random() * 1e4)}`;

async function registerViaUI(page, name = 'Test User') {
  const email = `e2e_${uid()}@test.com`;
  await page.goto('/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Passw0rd!');
  await page.getByLabel('Confirm password').fill('Passw0rd!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  return { email, password: 'Passw0rd!' };
}

module.exports = { uid, registerViaUI };
