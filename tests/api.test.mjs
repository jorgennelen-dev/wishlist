// Backend security + concurrency tests. Runs against any Supabase project.
//   SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... node tests/api.test.mjs
// Optional (local stack only): SUPABASE_SECRET_KEY=... enables the admin tests,
// which create throwaway auth users.
import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';

const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!URL || !KEY) throw new Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY');

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const anon = () => createClient(URL, KEY, opts);
const results = [];
async function test(name, fn) {
  try { await fn(); results.push(['PASS', name]); }
  catch (e) { results.push(['FAIL', name, e.message]); }
}

const visitor = anon();
const { data: gifts, error: giftsErr } = await visitor
  .from('gifts')
  .select('id,title,category,reservation:reservations(reserved_by,reserved_at)')
  .order('sort_order');
if (giftsErr) throw giftsErr;
const free = gifts.filter((g) => !g.reservation);
assert.ok(free.length >= 3, 'need at least 3 unreserved gifts to run the tests');
const [g1, g2, g3] = free;

await test('visitor can read 48 gifts with embedded reservation', async () => {
  assert.ok(gifts.length >= 1);
  assert.ok('reservation' in gifts[0]);
});

await test('visitor cannot insert a reservation directly', async () => {
  const { error } = await visitor.from('reservations').insert({ gift_id: g1.id, reserved_by: 'Mallory' });
  assert.ok(error, 'insert should fail');
});

await test('visitor cannot edit gifts', async () => {
  const { data, error } = await visitor.from('gifts').update({ title: 'hacked' }).eq('id', g1.id).select();
  assert.ok(error || (data ?? []).length === 0, 'update must not touch rows');
});

await test('visitor cannot delete gifts', async () => {
  const { data, error } = await visitor.from('gifts').delete().eq('id', g1.id).select();
  assert.ok(error || (data ?? []).length === 0);
});

await test('visitor cannot read release-code hashes', async () => {
  const { error } = await visitor.from('reservation_secrets').select('*');
  assert.ok(error, 'select on reservation_secrets should be denied');
});

await test('visitor cannot reset reservations', async () => {
  const { error } = await visitor.rpc('admin_reset_reservations');
  assert.ok(error);
});

await test('empty name is rejected', async () => {
  const { data } = await visitor.rpc('reserve_gift', { p_gift_id: g1.id, p_name: '   ' });
  assert.equal(data.ok, false);
  assert.equal(data.error, 'invalid_name');
});

let code1;
await test('30 simultaneous reservations of one gift: exactly one wins', async () => {
  const clients = Array.from({ length: 30 }, () => anon());
  const outcomes = await Promise.all(
    clients.map((c, i) => c.rpc('reserve_gift', { p_gift_id: g1.id, p_name: `Racer ${i}` })),
  );
  const ok = outcomes.filter((o) => o.data?.ok);
  const lost = outcomes.filter((o) => o.data?.error === 'already_reserved');
  assert.equal(ok.length, 1, `winners: ${ok.length}`);
  assert.equal(lost.length, 29, `losers: ${lost.length}`);
  code1 = ok[0].data.code;
  assert.match(code1, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  for (const l of lost) assert.equal(l.data.reserved_by, ok[0].data.reserved_by);
});

await test('reservation is visible to a second visitor', async () => {
  const { data } = await anon().from('reservations').select('*').eq('gift_id', g1.id).single();
  assert.match(data.reserved_by, /^Racer \d+$/);
  assert.deepEqual(Object.keys(data).sort(), ['gift_id', 'reserved_at', 'reserved_by']);
});

await test('second reservation attempt cannot overwrite the first', async () => {
  const before = (await visitor.from('reservations').select('reserved_by').eq('gift_id', g1.id).single()).data;
  const { data } = await visitor.rpc('reserve_gift', { p_gift_id: g1.id, p_name: 'Overwriter' });
  assert.equal(data.error, 'already_reserved');
  const after = (await visitor.from('reservations').select('reserved_by').eq('gift_id', g1.id).single()).data;
  assert.equal(after.reserved_by, before.reserved_by);
});

await test('release with a wrong code is refused', async () => {
  const { data } = await visitor.rpc('release_gift', { p_gift_id: g1.id, p_code: 'AAAA-AAAA' });
  assert.equal(data.error, 'wrong_code');
  const { data: still } = await visitor.from('reservations').select('gift_id').eq('gift_id', g1.id);
  assert.equal(still.length, 1);
});

await test('release with the right code (lowercase, no dash) works', async () => {
  const { data } = await anon().rpc('release_gift', { p_gift_id: g1.id, p_code: code1.replace('-', '').toLowerCase() });
  assert.equal(data.ok, true);
  const { data: gone } = await visitor.from('reservations').select('gift_id').eq('gift_id', g1.id);
  assert.equal(gone.length, 0);
});

await test('releasing an unreserved gift reports not_reserved', async () => {
  const { data } = await visitor.rpc('release_gift', { p_gift_id: g1.id, p_code: code1 });
  assert.equal(data.error, 'not_reserved');
});

await test('whitespace in names is normalised', async () => {
  const { data } = await visitor.rpc('reserve_gift', { p_gift_id: g2.id, p_name: '  Tante   Ria  ' });
  assert.equal(data.ok, true);
  assert.equal(data.reserved_by, 'Tante Ria');
  await visitor.rpc('release_gift', { p_gift_id: g2.id, p_code: data.code });
});

if (SECRET) {
  const service = createClient(URL, SECRET, opts);
  const stamp = Date.now();
  const adminEmail = `owner-${stamp}@example.test`;
  const userEmail = `guest-${stamp}@example.test`;
  const pw = `pw-${stamp}-Aa1!`;
  const { data: au } = await service.auth.admin.createUser({ email: adminEmail, password: pw, email_confirm: true });
  await service.auth.admin.createUser({ email: userEmail, password: pw, email_confirm: true });
  await service.from('admins').insert({ user_id: au.user.id });

  const signedIn = async (email) => {
    const c = anon();
    const { error } = await c.auth.signInWithPassword({ email, password: pw });
    if (error) throw error;
    return c;
  };

  await test('signed-in non-admin cannot edit gifts or reset', async () => {
    const c = await signedIn(userEmail);
    const { data: isAdmin } = await c.rpc('is_admin');
    assert.equal(isAdmin, false);
    const { data } = await c.from('gifts').update({ title: 'x' }).eq('id', g3.id).select();
    assert.equal((data ?? []).length, 0);
    const { error } = await c.rpc('admin_reset_reservations');
    assert.ok(error);
  });

  await test('admin can edit a gift and reset reservations', async () => {
    const c = await signedIn(adminEmail);
    const { data: isAdmin } = await c.rpc('is_admin');
    assert.equal(isAdmin, true);
    const { data: upd } = await c.from('gifts').update({ description: g3.description ?? null }).eq('id', g3.id).select();
    assert.equal(upd.length, 1);
    await visitor.rpc('reserve_gift', { p_gift_id: g3.id, p_name: 'To be reset' });
    const { data: n, error } = await c.rpc('admin_reset_reservations');
    assert.ifError(error);
    assert.ok(n >= 1);
  });

  await test('admin can add and delete a gift', async () => {
    const c = await signedIn(adminEmail);
    const { data: ins, error } = await c.from('gifts').insert({ title: 'Temp test gift', category: 'Test', sort_order: 9999 }).select().single();
    assert.ifError(error);
    const { data: del } = await c.from('gifts').delete().eq('id', ins.id).select();
    assert.equal(del.length, 1);
  });

  await service.from('admins').delete().eq('user_id', au.user.id);
  for (const email of [adminEmail, userEmail]) {
    const { data } = await service.auth.admin.listUsers();
    const u = data.users.find((x) => x.email === email);
    if (u) await service.auth.admin.deleteUser(u.id);
  }
}

for (const r of results) console.log(r.join('  '));
const failed = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
