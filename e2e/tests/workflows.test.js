const { expect } = require('chai');
const { newPage, registerViaUI, uid, visibleText } = require('./helpers');

describe('Workout workflows (system)', () => {
  it('log, view, edit and delete a workout', async () => {
    const { context, page } = await newPage();
    await registerViaUI(page, 'Workout Tester');

    await page.getByRole('button', { name: 'New workout' }).click();
    await page.getByRole('button', { name: 'Push Day' }).click();
    await page.locator('#picker').selectOption({ label: 'Barbell Bench Press' });
    await page.getByLabel('Set 1 weight').fill('60');
    await page.getByLabel('Set 1 reps').fill('8');
    // 60x8 + 20x10 + 20x10 = 880 kg
    expect(await visibleText(page.locator('.summary-bar'))).to.include('880 kg');
    await page.getByRole('button', { name: 'Finish workout' }).click();

    await page.waitForURL(/\/history$/);
    const card = page.locator('.workout-card', { hasText: 'Push Day' });
    await card.locator('.workout-row').click();
    expect(await visibleText(card.getByText('60 kg × 8'))).to.equal('60 kg × 8');

    await card.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Workout title').fill('Push Day (heavy)');
    await page.getByRole('button', { name: 'Save changes' }).click();
    const edited = page.locator('.workout-card', { hasText: 'Push Day (heavy)' });
    await edited.locator('.workout-row').click();

    await edited.getByRole('button', { name: 'Delete' }).click();
    await edited.getByRole('button', { name: 'Confirm?' }).click();
    expect(await visibleText(page.getByText('No workouts found'))).to.equal('No workouts found');
    await context.close();
  });

  it('create, edit and delete an exercise and a goal', async () => {
    const { context, page } = await newPage();
    await registerViaUI(page, 'Library Tester');
    const name = `Zercher Squat ${uid()}`;

    await page.getByRole('link', { name: 'Exercises' }).first().click();
    await page.getByRole('button', { name: 'New exercise' }).click();
    await page.getByLabel('Name').fill(name);
    await page.getByLabel('Muscle group').selectOption('legs');
    await page.getByRole('button', { name: 'Save exercise' }).click();
    const card = page.locator('.ex-card', { hasText: name });
    await card.waitFor();

    await page.getByRole('button', { name: `Edit ${name}` }).click();
    await page.getByLabel('Description / cues').fill('Bar in elbow crease');
    await page.getByRole('button', { name: 'Save exercise' }).click();
    expect(await visibleText(card.getByText('Bar in elbow crease'))).to.equal('Bar in elbow crease');

    await page.getByRole('link', { name: 'Goals' }).first().click();
    await page.getByRole('button', { name: 'New goal' }).click();
    await page.getByLabel('Exercise').selectOption({ label: name });
    await page.getByLabel('Target weight (kg)').fill('140');
    await page.getByRole('button', { name: 'Save goal' }).click();
    const goal = page.locator('.goal-card', { hasText: name });
    expect(await visibleText(goal)).to.include('140 kg');
    await goal.getByRole('button', { name: 'Mark done' }).click();
    await page.getByRole('heading', { name: /Achieved/ }).waitFor();
    await goal.locator('button').last().click();
    await goal.locator('button').last().click();
    await goal.waitFor({ state: 'detached' });

    await page.getByRole('link', { name: 'Exercises' }).first().click();
    await card.locator('button').last().click();
    await card.locator('button').last().click();
    await card.waitFor({ state: 'detached' });
    await context.close();
  });
});

describe('Real-time WebSockets across two browsers (system)', () => {
  it('a second member sees a new exercise and live activity without reloading', async () => {
    const a = await newPage();
    const b = await newPage();
    await registerViaUI(a.page, 'Alice Live');
    await registerViaUI(b.page, 'Bob Live');

    await b.page.getByRole('link', { name: 'Exercises' }).first().click();
    await a.page.getByRole('link', { name: 'Community' }).first().click();
    expect(await visibleText(a.page.getByText('Bob Live'))).to.include('Bob Live');

    // Alice creates an exercise through the REST API using her JWT
    const name = `Live Exercise ${uid()}`;
    const token = await a.page.evaluate(() => localStorage.getItem('ironlog_token'));
    const res = await a.page.request.post('/api/exercises', {
      headers: { Authorization: `Bearer ${token}` },
      data: { name, muscleGroup: 'arms', equipment: 'cable' },
    });
    expect(res.status()).to.equal(201);

    // Bob's page updates through the WebSocket event, with no reload
    await b.page.locator('.ex-card', { hasText: name }).waitFor({ timeout: 10000 });
    // Alice's live feed shows the activity item
    await a.page.locator('.feed-item', { hasText: name }).waitFor({ timeout: 10000 });

    await a.context.close();
    await b.context.close();
  });
});
