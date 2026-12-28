import { randomInt, randomUUID } from 'node:crypto';

import { expect, test as base, type Page } from '@playwright/test';

// Sign-in allows only a few tries per network address, so every visitor in these tests gets their own.
// (On Vercel this header is set by Vercel and can't be faked.)
const ownAddress = () => ({ 'x-forwarded-for': `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` });
const test = base.extend({ extraHTTPHeaders: ({}, provide) => provide(ownAddress()) });

test.skip(!process.env.DATABASE_URL, 'accounts need a database');

const password = 'a long enough password';
const newEmail = () => `${randomUUID()}@example.com`;

async function createAccount(page: Page, email: string) {
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: 'Create account' }).click();
}
async function signIn(page: Page, email: string, pass = password) {
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password').fill(pass);
  await dialog.locator('button[type=submit]').click();
}
const send = (from: Page, path: string, method: string, body?: unknown) =>
  from.evaluate(async ([to, how, data]) => (await fetch(to as string, { method: how as string, body: data ? JSON.stringify(data) : undefined })).status, [path, method, body]);

test('keep a message, find it again after signing out, then delete everything', async ({ page }) => {
  const email = newEmail();
  await page.goto('/');
  await page.getByLabel('Your message in Greeklish').fill('8elw ena kafe');
  await page.getByRole('button', { name: 'Keep', exact: true }).click();
  await createAccount(page, email); // the message is still there after signing up
  await page.getByRole('link', { name: 'Kept. See it' }).click();
  await expect(page.getByText(`Signed in as ${email}.`)).toBeVisible();
  await expect(page.getByText('Θέλω ένα καφέ')).toBeVisible();

  await page.getByRole('link', { name: /^Open/ }).click();
  await expect(page.getByLabel('Your message in Greeklish')).toHaveValue('8elw ena kafe');

  await page.getByRole('link', { name: 'Kept', exact: true }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await page.goto('/kept');
  await expect(page.getByText('Sign in to see the messages you kept.')).toBeVisible();

  await page.getByRole('main').getByRole('button', { name: 'Sign in' }).click();
  await signIn(page, email, 'the wrong password');
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await expect(dialog.getByRole('alert')).toHaveText("That email and password don't match.");
  await dialog.getByLabel('Password').fill(password);
  await dialog.locator('button[type=submit]').click();

  await page.getByRole('button', { name: 'Delete Θέλω ένα καφέ' }).click();
  await page.getByRole('button', { name: 'Delete it' }).click();
  await expect(page.getByText('Nothing yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await page.getByLabel('Your password').fill(password);
  await page.getByRole('dialog').getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Write Greeklish. Get proper Greek.');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('your words follow you to another browser', async ({ page, browser, baseURL }) => {
  const email = newEmail();
  const add = async (on: Page, typed: string, written: string) => {
    await on.getByRole('button', { name: 'Your words' }).click();
    const list = on.getByRole('dialog', { name: 'Your words' });
    await list.getByLabel('When I type').fill(typed);
    await list.getByLabel('write', { exact: true }).fill(written);
    await list.getByRole('button', { name: 'Add' }).click();
    await expect(list.getByRole('button', { name: `Forget ${typed}` })).toBeVisible();
    await list.getByRole('button', { name: 'Close' }).click();
  };
  await page.goto('/');
  await add(page, 'dani', 'Ντάνι');
  await page.getByRole('button', { name: 'Sign in' }).click();
  const joined = page.waitForResponse((r) => r.url().endsWith('/api/words') && r.request().method() === 'POST');
  await createAccount(page, email);
  expect((await joined).status()).toBe(200);
  const added = page.waitForResponse((r) => r.url().endsWith('/api/words') && r.request().method() === 'PUT');
  await add(page, 'mpilaki', 'Μπιλάκι');
  expect((await added).status()).toBe(204);

  const other = await browser.newPage({ baseURL, extraHTTPHeaders: ownAddress() });
  await other.goto('/');
  await add(other, 'dani', 'Ντάνυ'); // the account's own spelling wins over this one
  await add(other, 'soula', 'Σούλα');
  await other.getByRole('button', { name: 'Sign in' }).click();
  await signIn(other, email);
  await expect(other).toHaveURL(/\/kept$/);
  await other.getByRole('button', { name: 'Your words' }).click();
  const list = other.getByRole('dialog', { name: 'Your words' });
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await expect(list).toContainText('Ντάνι');
  await expect(list).not.toContainText('Ντάνυ');
  await expect(list).toContainText('Saved in your account.');
  await other.close();
});

test('the save addresses check who is asking and what they send', async ({ page, request, browser, baseURL }) => {
  for (const path of ['/api/kept', '/api/words']) expect((await request.post(path, { data: {} })).status()).toBe(403); // no Origin: not from a page
  await page.goto('/');
  const good = { typed: 'geia', greek: 'Γεια' };
  expect(await send(page, '/api/kept', 'POST', good)).toBe(401);
  expect(await send(page, '/api/words', 'PUT', { typed: 'dani', written: 'Ντάνι' })).toBe(401);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await createAccount(page, newEmail());
  await expect(page).toHaveURL(/\/kept$/);
  expect(await send(page, '/api/kept', 'POST', { ...good, typed: '' })).toBe(400);
  expect(await send(page, '/api/kept', 'POST', { ...good, more: 1 })).toBe(400);
  expect(await send(page, '/api/kept', 'POST', good)).toBe(201);
  expect(await send(page, '/api/words', 'PUT', { typed: 'two words', written: 'x' })).toBe(400);
  expect(await send(page, '/api/words', 'PUT', { typed: 'dani', written: 'Ντάνι' })).toBe(204);
  expect(await send(page, '/api/words', 'PUT', { typed: 'dani', written: null })).toBe(204);

  const deleting = page.waitForRequest((sent) => sent.method() === 'DELETE');
  await page.route('**/api/kept/*', (route) => route.abort());
  await page.reload();
  await page.getByRole('button', { name: 'Delete Γεια' }).click();
  await page.getByRole('button', { name: 'Delete it' }).click();
  const path = new URL((await deleting).url()).pathname;
  const stranger = await browser.newPage({ baseURL, extraHTTPHeaders: ownAddress() });
  await stranger.goto('/');
  await stranger.getByRole('button', { name: 'Sign in' }).click();
  await createAccount(stranger, newEmail());
  await expect(stranger).toHaveURL(/\/kept$/);
  expect(await send(stranger, path, 'DELETE')).toBe(404);
  await page.unrouteAll();
  await page.reload();
  await expect(page.getByText('Γεια', { exact: true })).toBeVisible();
});

test('guessing passwords is slowed down', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
  const dialog = page.getByRole('dialog', { name: 'Your account' });
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await dialog.getByLabel('Email').fill(newEmail());
  for (const guess of ['first guess', 'second guess', 'third guess', 'fourth guess']) {
    await dialog.getByLabel('Password').fill(guess);
    await dialog.locator('button[type=submit]').click();
    await expect(dialog.locator('button[type=submit]')).toBeEnabled();
  }
  await expect(dialog.getByRole('alert')).toContainText('Too many tries.');
});
