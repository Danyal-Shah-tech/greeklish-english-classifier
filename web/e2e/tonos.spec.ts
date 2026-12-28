import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const paper = (page: Page) => page.getByLabel('Your message in Greeklish');
const greek = (page: Page) => page.locator('.inside .greek');
/** The answer as a screen reader or a copy would get it. */
const answer = (page: Page) =>
  greek(page).evaluate((p) => {
    const copy = p.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.shown, .unseen').forEach((e) => e.remove());
    return copy.textContent;
  });

test('typing opens the tin with proper Greek inside', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.tin')).not.toHaveClass(/open/);
  await paper(page).fill('kalhmera, ti kaneis?');
  await expect(page.locator('.tin')).toHaveClass(/open/);
  await expect.poll(() => answer(page)).toBe('Καλημέρα, τι κάνεις;');
  await expect(greek(page).locator('.accent .fish')).toHaveCount(2);
  await expect(page.getByText('You type by look: h for η.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.locator('.tin')).not.toHaveClass(/open/);
  await expect(paper(page)).toBeFocused();
});

for (const [name, says, line] of [
  ['By sound', 'Καλημέρα! Πώς είσαι; Θα πάμε για καφέ σήμερα;', /by sound: o for ω/],
  ['By look', 'Θα έρθω στις 9, φέρε και το λάπτοπ σου!', /by look: w for ω, 8 for θ/],
  ['By keys', 'Μπορώ να έρθω κι εγώ; Τι θα φάμε;', /by where the keys are: v for ω, u for θ/],
] as const) {
  test(`the example "${name}" works`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name }).click();
    await expect.poll(() => answer(page)).toBe(says);
    await expect(page.locator('#habit')).toHaveText(line);
  });
}

test('changing a word, then always writing it that way', async ({ page }) => {
  await page.goto('/');
  await paper(page).fill('o dani einai edw');
  await expect(greek(page)).toBeVisible();
  const word = page.locator('.word[data-i="2"]');
  await word.click();
  const menu = page.getByRole('dialog', { name: /^Change/ });
  await expect(menu).toContainText('You typed dani');
  await menu.getByLabel('Or write it yourself').fill('Ντανιάλ');
  await menu.getByRole('button', { name: 'Use it' }).click();
  await expect(menu).toBeHidden();
  await expect.poll(() => answer(page)).toBe('Ο Ντανιάλ είναι εδώ');
  await page.getByRole('button', { name: 'Always do this' }).click();
  await expect(page.getByText('From now on, dani is always Ντανιάλ.')).toBeVisible();

  await page.reload();
  await paper(page).fill('pou einai o dani?');
  await expect.poll(() => answer(page)).toBe('Πού είναι ο Ντανιάλ;');
  await page.getByRole('button', { name: 'Your words' }).click();
  const list = page.getByRole('dialog', { name: 'Your words' });
  await expect(list).toContainText('Ντανιάλ');
  await list.getByRole('button', { name: 'Forget dani' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(0);
  await list.getByRole('button', { name: 'Close' }).click();
  await expect.poll(() => answer(page)).not.toContain('Ντανιάλ');
});

test('picking another reading, and leaving the menu with Escape', async ({ page }) => {
  await page.goto('/');
  await paper(page).fill('pos eisai');
  await expect(greek(page)).toBeVisible();
  const first = page.locator('.word').first();
  await first.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(first).toBeFocused();
  const before = await answer(page);
  const other = before === 'Πώς είσαι' ? 'Πως' : 'Πώς';
  await first.click();
  await page.getByRole('dialog').getByRole('button', { name: other, exact: true }).click();
  await expect.poll(() => answer(page)).toBe(`${other} είσαι`);
});

test('adding a word by hand checks what was written', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Your words' }).click();
  const list = page.getByRole('dialog', { name: 'Your words' });
  await list.getByLabel('When I type').fill('two words');
  await list.getByLabel('write', { exact: true }).fill('Ντάνι');
  await list.getByRole('button', { name: 'Add' }).click();
  await expect(list.getByRole('alert')).toContainText('one word in English letters');
  await list.getByLabel('When I type').fill('dani');
  await list.getByRole('button', { name: 'Add' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(1);
});

test('copy gives normal letters, and a shared link opens the same message', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  await paper(page).fill('8elw & na sou pw #kati');
  await expect(greek(page)).toBeVisible();
  await page.getByRole('button', { name: 'Copy' }).click();
  await expect(page.getByText('Copied, with normal accents.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Θέλω & να σου πω #kati');
  await page.goto(`/#t=${encodeURIComponent('8elw & na sou pw')}`);
  await expect(paper(page)).toHaveValue('8elw & na sou pw');
  await expect(page).toHaveURL(/\/$/); // the message doesn't stay in the address
});

test('a message shared from another app arrives on the paper', async ({ page, request }) => {
  const reply = await request.post('/share', { multipart: { text: 'pame gia kafe?' }, maxRedirects: 0 });
  expect(reply.status()).toBe(303);
  await page.goto(reply.headers().location);
  await expect.poll(() => answer(page)).toBe('Πάμε για καφέ;');
  expect((await request.post('/share', { multipart: { title: '' }, maxRedirects: 0 })).headers().location).toBe('/');
});

test('English stays English', async ({ page }) => {
  await page.goto('/');
  await paper(page).fill('How are you today?');
  await expect(page.getByText('This looks like English, so it stays as it is.')).toBeVisible();
  expect(await answer(page)).toBe('How are you today?');
});

test('when the engine can’t be reached, the page says what to do', async ({ page }) => {
  await page.goto('/');
  await page.route('**/api/greek', (route) => route.abort());
  await paper(page).fill('ti kaneis');
  await expect(page.getByText('Tonos can’t be reached. Check your connection')).toBeVisible();
  await page.unroute('**/api/greek');
  await paper(page).fill('ti kaneis?');
  await expect.poll(() => answer(page)).toBe('Τι κάνεις;');
});

test('a long message fits and nothing runs off the page', async ({ page }) => {
  await page.goto('/');
  await paper(page).fill('den katalavainw giati argei toso poly na apanthsei. '.repeat(36));
  await expect(greek(page)).toHaveClass(/greek-small/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const inside = await page.evaluate(() => {
    const [tin, text] = ['.tin', '.inside'].map((s) => document.querySelector(s)!.getBoundingClientRect());
    return text.bottom <= tin.bottom && text.right <= tin.right;
  });
  expect(inside).toBe(true);
});

test('accents don’t swim for people who asked for less motion', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto('/');
  await paper(page).fill('kalimera');
  await expect(greek(page)).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  await page.close();
});

test('accessibility', async ({ page }) => {
  await page.goto('/');
  const check = async () => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
  };
  await check();
  await paper(page).fill('o dani mou eipe oti erxetai');
  await expect(greek(page)).toBeVisible();
  await page.waitForTimeout(1800);
  await check();
  await page.locator('.word').nth(1).click();
  await check();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Your words' }).click();
  await check();
});

test('an unknown page points back', async ({ page }) => {
  expect((await page.goto('/nothing-here'))?.status()).toBe(404);
  await page.getByRole('link', { name: 'Go to the table' }).click();
  await expect(paper(page)).toBeVisible();
});
