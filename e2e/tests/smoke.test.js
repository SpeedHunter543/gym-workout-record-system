const { expect } = require('chai');
const { BASE_URL, newPage, registerViaUI, visibleText } = require('./helpers');

describe('Smoke tests (system)', () => {
  it('API health is up through the web server', async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    expect(res.status).to.equal(200);
    expect((await res.json()).db).to.equal('up');
  });

  it('a visitor who is not logged in is sent to the login page', async () => {
    const { context, page } = await newPage();
    await page.goto('/history');
    await page.waitForURL(/\/login$/);
    expect(await visibleText(page.getByRole('heading', { name: 'Welcome back' }))).to.equal('Welcome back');
    await context.close();
  });

  it('register, log out, wrong password, then log back in', async () => {
    const { context, page } = await newPage();
    const { email, password } = await registerViaUI(page, 'Smoke Tester');
    expect(await visibleText(page.locator('.hero'))).to.include('Smoke');

    await page.getByRole('button', { name: 'Log out' }).click();
    await page.waitForURL(/\/login$/);
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('wrong-pass-1');
    await page.getByRole('button', { name: 'Log in' }).click();
    expect(await visibleText(page.getByRole('alert'))).to.include('Invalid email or password');

    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Log in' }).click();
    await page.getByRole('heading', { name: 'Dashboard' }).waitFor();
    await context.close();
  });

  it('works on a phone-sized screen', async () => {
    const { context, page } = await newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
    await registerViaUI(page, 'Mobile Tester');
    expect(await page.locator('.mobile-nav').isVisible()).to.equal(true);
    await context.close();
  });
});
