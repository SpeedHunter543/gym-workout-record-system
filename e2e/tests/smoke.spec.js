const { test, expect } = require('@playwright/test');
const { registerViaUI } = require('./helpers');

test.describe('Smoke', () => {
  test('API health is up through the web server proxy', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.ok()).toBeTruthy();
    expect((await res.json()).db).toBe('up');
  });

  test('unauthenticated users are redirected to login', async ({ page }) => {
    await page.goto('/history');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });

  test('register, see dashboard, log out and log back in', async ({ page, isMobile }) => {
    const { email, password } = await registerViaUI(page, 'Smoke Tester');
    await expect(page.locator('.hero')).toContainText('Smoke');
    if (isMobile) return;
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('wrong-pass-1');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('alert')).toContainText('Invalid email or password');
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });
});
