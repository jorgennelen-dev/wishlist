// End-to-end test in two independent phone browsers (separate sessions).
//   BASE_URL=http://localhost:4173/ SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... node tests/e2e.test.mjs
// Optional SUPABASE_SECRET_KEY (local stack only) adds the admin-area test.
// Leaves the database as it found it: every reservation made here is released.
import { chromium, devices } from 'playwright';
import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:4173/';
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false },
});
const SECRET = process.env.SUPABASE_SECRET_KEY;
const SHOTS = new URL('./screenshots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

const results = [];
async function step(name, fn) {
  const t = Date.now();
  try {
    await fn();
    results.push(['PASS', name, `${Date.now() - t}ms`]);
  } catch (e) {
    results.push(['FAIL', name, e.message.split('\n')[0]]);
  }
}

// Pick three gifts that are free right now.
const { data: all } = await sb.from('gifts').select('id,title,reservation:reservations(gift_id)').order('sort_order');
const free = all.filter((g) => !g.reservation);
assert.ok(free.length >= 3, 'need 3 free gifts');
const [G1, G2, G3] = free;
const cleanup = []; // [giftId, code]

// PW_PROXY: route the browser through an HTTP proxy (CI sandboxes).
const browser = await chromium.launch(process.env.PW_PROXY ? { proxy: { server: process.env.PW_PROXY } } : {});
const phoneA = await browser.newContext({ ...devices['iPhone 13'] });
const phoneB = await browser.newContext({ ...devices['Pixel 7'] });
const A = await phoneA.newPage();
const B = await phoneB.newPage();
const consoleErrors = [];
for (const p of [A, B]) p.on('pageerror', (e) => consoleErrors.push(e.message));

const card = (page, title) => page.locator('li', { has: page.getByRole('heading', { name: title, exact: true }) });

async function countIs(locator, n, timeout = 5000) {
  const end = Date.now() + timeout;
  let c;
  while (Date.now() < end) {
    c = await locator.count();
    if (c === n) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`expected ${n} elements, found ${c}`);
}

async function noHorizontalScroll(page) {
  const { sw, cw } = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }));
  assert.ok(sw <= cw, `page is ${sw}px wide in a ${cw}px viewport`);
}

await step('both phones load the wishlist and go live', async () => {
  await Promise.all([A.goto(BASE), B.goto(BASE)]);
  for (const p of [A, B]) {
    await p.getByRole('heading', { level: 1, name: 'Jorgen’s Wishlist 2026' }).waitFor();
    await p.getByText('Live', { exact: true }).waitFor({ timeout: 15000 });
    assert.equal(await p.locator('main li').count(), all.length);
  }
});

await step('no horizontal scrolling at 390px and 320px', async () => {
  await noHorizontalScroll(A);
  await A.screenshot({ path: SHOTS + 'phone-390-top.png' });
  await A.screenshot({ path: SHOTS + 'phone-390-full.png', fullPage: true });
  const small = await browser.newContext({ ...devices['iPhone SE'], viewport: { width: 320, height: 640 } });
  const s = await small.newPage();
  await s.goto(BASE);
  await s.locator('main li').first().waitFor();
  await noHorizontalScroll(s);
  await s.screenshot({ path: SHOTS + 'phone-320-top.png' });
  await small.close();
});

await step('reserve buttons are at least 44px tall', async () => {
  const box = await card(A, G1.title).getByRole('button', { name: /^Reserve/ }).boundingBox();
  assert.ok(box.height >= 44, `height ${box.height}`);
});

let codeA;
await step('phone A reserves a gift and gets a release code', async () => {
  await card(A, G1.title).getByRole('button', { name: /^Reserve/ }).click();
  const dlg = A.getByRole('dialog');
  await dlg.getByLabel('Your name').fill('Anna');
  await A.screenshot({ path: SHOTS + 'reserve-dialog.png' });
  await dlg.getByRole('button', { name: 'Reserve gift' }).click();
  await dlg.getByText('Release code').waitFor();
  codeA = (await dlg.locator('code').textContent()).trim();
  assert.match(codeA, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  cleanup.push([G1.id, codeA]);
  await A.screenshot({ path: SHOTS + 'reserve-success.png' });
  await dlg.getByRole('button', { name: 'Done' }).click();
  await card(A, G1.title).getByText('Reserved by Anna (you)').waitFor();
});

await step('phone B sees it reserved without reloading (realtime)', async () => {
  await card(B, G1.title).getByText('Reserved by Anna', { exact: true }).waitFor({ timeout: 8000 });
  assert.equal(await card(B, G1.title).getByRole('button', { name: /^Reserve/ }).count(), 0);
});

await step('both phones tap Reserve on the same gift at once: one wins', async () => {
  for (const [p, n] of [[A, 'Anna'], [B, 'Ben']]) {
    await card(p, G2.title).getByRole('button', { name: /^Reserve/ }).click();
    await p.getByRole('dialog').getByLabel('Your name').fill(n);
  }
  await Promise.all([A, B].map((p) => p.getByRole('dialog').getByRole('button', { name: 'Reserve gift' }).click()));
  const outcome = async (p) => {
    const d = p.getByRole('dialog');
    await d.getByText(/Release code|just before you/).first().waitFor();
    return (await d.getByText('Release code').count()) ? 'won' : 'lost';
  };
  const [oa, ob] = await Promise.all([outcome(A), outcome(B)]);
  assert.deepEqual([oa, ob].sort(), ['lost', 'won']);
  const winner = oa === 'won' ? A : B;
  const loser = oa === 'won' ? B : A;
  cleanup.push([G2.id, (await winner.getByRole('dialog').locator('code').textContent()).trim()]);
  await loser.screenshot({ path: SHOTS + 'already-reserved.png' });
  await winner.getByRole('dialog').getByRole('button', { name: 'Done' }).click();
  await loser.getByRole('dialog').getByRole('button', { name: 'Back to the list' }).click();
});

await step('an open reserve sheet switches to "already reserved" when someone else is first', async () => {
  await card(B, G3.title).getByRole('button', { name: /^Reserve/ }).click();
  await B.getByRole('dialog').getByLabel('Your name').fill('Ben');
  const { data } = await sb.rpc('reserve_gift', { p_gift_id: G3.id, p_name: 'Carla' });
  cleanup.push([G3.id, data.code]);
  await B.getByRole('dialog').getByText('Carla').waitFor({ timeout: 8000 });
  await B.getByRole('dialog').getByRole('button', { name: 'Back to the list' }).click();
});

await step('phone B cannot release Anna’s gift with a wrong code', async () => {
  await card(B, G1.title).getByRole('button', { name: /Release/ }).click();
  const d = B.getByRole('dialog');
  await d.getByLabel('Release code').fill('ZZZZ-ZZZZ');
  await d.getByRole('button', { name: 'Release reservation' }).click();
  await d.getByText('That code does not match this reservation.').waitFor();
  await d.getByRole('button', { name: 'Keep reservation' }).click();
  await card(A, G1.title).getByText('Reserved by Anna (you)').waitFor();
});

await step('reservation survives a page refresh', async () => {
  await A.reload();
  await card(A, G1.title).getByText('Reserved by Anna (you)').waitFor();
});

await step('phone A releases with one tap; phone B sees it available again', async () => {
  await card(A, G1.title).getByRole('button', { name: /Release/ }).click();
  const d = A.getByRole('dialog');
  assert.equal(await d.getByLabel('Release code').count(), 0, 'own reservation must not ask for a code');
  await d.getByRole('button', { name: 'Release reservation' }).click();
  await card(A, G1.title).getByRole('button', { name: /^Reserve/ }).waitFor();
  await card(B, G1.title).getByRole('button', { name: /^Reserve/ }).waitFor({ timeout: 8000 });
  cleanup.splice(cleanup.findIndex((c) => c[0] === G1.id), 1);
});

await step('release from another device with the code', async () => {
  const [, code] = cleanup.find((c) => c[0] === G3.id);
  await card(A, G3.title).getByRole('button', { name: /Release/ }).click();
  const d = A.getByRole('dialog');
  await d.getByLabel('Release code').fill(code.toLowerCase().replace('-', ' '));
  await d.getByRole('button', { name: 'Release reservation' }).click();
  await card(B, G3.title).getByRole('button', { name: /^Reserve/ }).waitFor({ timeout: 8000 });
  cleanup.splice(cleanup.findIndex((c) => c[0] === G3.id), 1);
});

await step('search, status filter, category sheet and empty state', async () => {
  const search = A.getByRole('searchbox', { name: 'Search gifts' });
  await search.fill('synth');
  await A.waitForTimeout(150);
  const n = await A.locator('main li').count();
  assert.ok(n >= 2 && n < all.length, `synth matched ${n}`);
  await search.fill('zzzz-nothing');
  await A.getByText('No gifts match').waitFor();
  await A.screenshot({ path: SHOTS + 'empty-state.png' });
  await A.getByRole('button', { name: 'Show all gifts' }).click();
  await countIs(A.locator('main li'), all.length);

  await A.getByRole('button', { name: 'Categories' }).click();
  await A.screenshot({ path: SHOTS + 'category-sheet.png' });
  await A.getByRole('dialog').getByRole('button', { name: /Music production/ }).click();
  await countIs(A.locator('main section'), 1);
  await A.getByRole('button', { name: 'Remove filter: Music production' }).click();

  await A.getByRole('radio', { name: /Reserved/ }).click();
  await countIs(A.locator('main li'), all.filter((g) => g.reservation).length + 1); // + G2 from the race test
  await A.getByRole('radio', { name: /All/ }).click();
});

await step('keyboard: Escape closes the reserve sheet and nothing is saved', async () => {
  await card(A, G1.title).getByRole('button', { name: /^Reserve/ }).click();
  await A.keyboard.press('Escape');
  await A.getByRole('dialog').waitFor({ state: 'hidden' });
  const { data } = await sb.from('reservations').select('gift_id').eq('gift_id', G1.id);
  assert.equal(data.length, 0);
});

if (SECRET) {
  await step('admin: sign in, edit a gift (visitors see it live), reset reservations', async () => {
    const svc = createClient(process.env.SUPABASE_URL, SECRET, { auth: { persistSession: false } });
    const email = `owner-e2e-${Date.now()}@example.test`;
    const password = `pw-${Date.now()}-Aa1!`;
    const { data: u } = await svc.auth.admin.createUser({ email, password, email_confirm: true });
    await svc.from('admins').insert({ user_id: u.user.id });
    try {
      const adm = await phoneA.newPage();
      await adm.goto(new URL('admin/', BASE).href);
      await adm.getByLabel('Email').fill(email);
      await adm.getByLabel('Password').fill(password);
      await adm.getByRole('button', { name: 'Sign in' }).click();
      await adm.getByRole('tab', { name: /Gifts/ }).waitFor();
      await adm.screenshot({ path: SHOTS + 'admin-gifts.png' });

      const row = adm.locator('li', { hasText: G1.title }).filter({ has: adm.getByRole('button', { name: 'Edit' }) });
      await row.getByRole('button', { name: 'Edit' }).click();
      const d = adm.getByRole('dialog');
      await d.getByLabel('Name').fill(`${G1.title} (edited)`);
      await d.getByRole('button', { name: 'Save changes' }).click();
      await B.getByRole('heading', { name: `${G1.title} (edited)` }).waitFor({ timeout: 8000 });
      await adm.locator('li', { hasText: `${G1.title} (edited)` }).getByRole('button', { name: 'Edit' }).click();
      await d.getByLabel('Name').fill(G1.title);
      await d.getByRole('button', { name: 'Save changes' }).click();
      await B.getByRole('heading', { name: G1.title, exact: true }).waitFor({ timeout: 8000 });

      await adm.getByRole('tab', { name: /Reserved/ }).click();
      await adm.screenshot({ path: SHOTS + 'admin-reservations.png' });
      await adm.getByRole('button', { name: 'Reset all reservations' }).click();
      await adm.getByRole('dialog').getByRole('button', { name: /^Remove \d+ reservations$/ }).click();
      await card(B, G2.title).getByRole('button', { name: /^Reserve/ }).waitFor({ timeout: 8000 });
      cleanup.length = 0;
    } finally {
      await svc.auth.admin.deleteUser(u.user.id);
    }
  });
}

await step('no uncaught errors in either browser', async () => {
  assert.deepEqual(consoleErrors, []);
});

for (const [id, code] of cleanup) await sb.rpc('release_gift', { p_gift_id: id, p_code: code });
await browser.close();

for (const r of results) console.log(r.join('  '));
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
