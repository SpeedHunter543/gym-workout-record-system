const { test, expect } = require('@playwright/test');
const { registerViaUI, uid } = require('./helpers');

test.describe('Workout record workflows', () => {
  test('log, view, edit and delete a workout', async ({ page }) => {
    await registerViaUI(page, 'Workout Tester');
    await page.getByRole('button', { name: 'New workout' }).click();
    await page.getByRole('button', { name: 'Push Day' }).click();
    await page.locator('#picker').selectOption({ label: 'Barbell Bench Press' });
    await page.getByLabel('Set 1 weight').fill('60');
    await page.getByLabel('Set 1 reps').fill('8');
    await expect(page.locator('.summary-bar')).toContainText('880 kg'); // 60x8 + 20x10 + 20x10
    await page.getByRole('button', { name: 'Finish workout' }).click();

    await expect(page).toHaveURL(/\/history$/);
    const card = page.locator('.workout-card', { hasText: 'Push Day' });
    await expect(card).toBeVisible();
    await card.locator('.workout-row').click();
    await expect(card.getByText('60 kg × 8')).toBeVisible();

    await card.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Workout title').fill('Push Day (heavy)');
    await page.getByRole('button', { name: 'Save changes' }).click();
    const edited = page.locator('.workout-card', { hasText: 'Push Day (heavy)' });
    await expect(edited).toBeVisible();

    await edited.locator('.workout-row').click();
    await edited.getByRole('button', { name: 'Delete' }).click();
    await edited.getByRole('button', { name: 'Confirm?' }).click();
    await expect(page.getByText('No workouts found')).toBeVisible();
  });

  test('create, edit and delete an exercise and a goal', async ({ page }) => {
    await registerViaUI(page, 'Library Tester');
    const name = `Zercher Squat ${uid()}`;
    await page.getByRole('link', { name: 'Exercises' }).first().click();
    await page.getByRole('button', { name: 'New exercise' }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByLabel('Muscle group').selectOption('legs');
    await page.getByRole('button', { name: 'Save exercise' }).click();
    await expect(page.locator('.ex-card', { hasText: name })).toBeVisible();

    await page.getByRole('button', { name: `Edit ${name}` }).click();
    await page.getByLabel('Description / cues').fill('Bar in elbow crease');
    await page.getByRole('button', { name: 'Save exercise' }).click();
    await expect(page.locator('.ex-card', { hasText: name })).toContainText('Bar in elbow crease');

    await page.getByRole('link', { name: 'Goals' }).first().click();
    await page.getByRole('button', { name: 'New goal' }).click();
    await page.getByLabel('Exercise').selectOption({ label: name });
    await page.getByLabel('Target weight (kg)').fill('140');
    await page.getByRole('button', { name: 'Save goal' }).click();
    const goal = page.locator('.goal-card', { hasText: name });
    await expect(goal).toContainText('140 kg');
    await goal.getByRole('button', { name: 'Mark done' }).click();
    await expect(page.getByRole('heading', { name: /Achieved/ })).toBeVisible();
    await goal.locator('button').last().click();
    await goal.locator('button').last().click();
    await expect(goal).toHaveCount(0);

    await page.getByRole('link', { name: 'Exercises' }).first().click();
    const card = page.locator('.ex-card', { hasText: name });
    await card.locator('button').last().click();
    await card.locator('button').last().click();
    await expect(card).toHaveCount(0);
  });
});

test.describe('Real-time (WebSockets) across clients', () => {
  test('a second member sees new exercises and activity live', async ({ browser }) => {
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const a = await ctxA.newPage();
    const b = await ctxB.newPage();
    await registerViaUI(a, 'Alice Live');
    await registerViaUI(b, 'Bob Live');

    await b.getByRole('link', { name: 'Exercises' }).first().click();
    await a.getByRole('link', { name: 'Community' }).first().click();
    await expect(a.getByText('Bob Live').first()).toBeVisible();

    const name = `Live Exercise ${uid()}`;
    // Alice creates an exercise through the API using her token
    const token = await a.evaluate(() => localStorage.getItem('ironlog_token'));
    const res = await a.request.post('/api/exercises', {
      headers: { Authorization: `Bearer ${token}` },
      data: { name, muscleGroup: 'arms', equipment: 'cable' },
    });
    expect(res.status()).toBe(201);

    // Bob's page updates without a reload
    await expect(b.locator('.ex-card', { hasText: name })).toBeVisible();
    // Alice's community feed shows her own activity live
    await expect(a.locator('.feed-item', { hasText: name })).toBeVisible();

    await ctxA.close();
    await ctxB.close();
  });
});
