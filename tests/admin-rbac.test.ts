// Board roles (registrar, finance, facilities, growth) must be enforced by the server, not just hidden in the menu.
// Covers: each role reaches only its own group, nobody can raise their own role, and the four-eyes sanction rule can't be talked around.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ADMIN_EMAIL, ADMIN_PASSWORD, startTestServer, type Client, type TestServer } from './helpers/server';

let srv: TestServer;
const PW = 'Board-Test-Pass-9!';

function hash(password: string) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('hex')}$${h.toString('hex')}`;
}

function addAdmin(id: string, email: string, subRole: string) {
  const db = new DatabaseSync(path.join(srv.dir, 'careverified.db'));
  try {
    db.prepare("INSERT INTO users (id,email,password_hash,role,name,created_at,admin_sub_role) VALUES (?,?,?,?,?,?,?)")
      .run(id, email, hash(PW), 'admin', `Test ${subRole}`, new Date().toISOString(), subRole);
  } finally { db.close(); }
}

async function signIn(email: string, password = PW): Promise<Client> {
  const c = srv.client();
  const r = await c.login(email, password, 'admin');
  assert.equal(r.status, 200, `sign-in as ${email}: ${JSON.stringify(r.data)}`);
  return c;
}

let superAdmin: Client;

before(async () => {
  srv = await startTestServer();
  addAdmin('usr-t-finance', 'finance@board.test', 'finance');
  addAdmin('usr-t-registrar', 'registrar@board.test', 'registrar');
  addAdmin('usr-t-registrar2', 'registrar2@board.test', 'registrar');
  superAdmin = await signIn(ADMIN_EMAIL, ADMIN_PASSWORD);
});
after(async () => { await srv?.stop(); });

test('each Board role reaches only its own group of admin routes', async () => {
  const fin = await signIn('finance@board.test');
  assert.equal((await fin.call('GET', '/api/admin/payouts/overview')).status, 200, 'finance: payouts (ops)');
  assert.equal((await fin.call('GET', '/api/admin/practitioners')).status, 403, 'finance: practitioners (registry)');
  assert.equal((await fin.call('GET', '/api/admin/facilities/pending')).status, 403, 'finance: facility approvals');
  assert.equal((await fin.call('GET', '/api/admin/literature')).status, 403, 'finance: literature (growth)');

  const reg = await signIn('registrar@board.test');
  assert.equal((await reg.call('GET', '/api/admin/practitioners')).status, 200, 'registrar: practitioners');
  assert.equal((await reg.call('GET', '/api/admin/payouts/overview')).status, 403, 'registrar: payouts');
  assert.equal((await reg.call('POST', '/api/payments/pay-x/refund', { reason: 'test' })).status, 403, 'registrar: refunds');
  assert.equal((await reg.call('GET', '/api/admin/tourism/facilities')).status, 403, 'registrar: tourism');

  assert.equal((await superAdmin.call('GET', '/api/admin/payouts/overview')).status, 200, 'super-admin: payouts');
  assert.equal((await superAdmin.call('GET', '/api/admin/practitioners')).status, 200, 'super-admin: practitioners');
  assert.equal((await superAdmin.call('GET', '/api/admin/literature')).status, 200, 'super-admin: literature');
});

test('an admin cannot raise their own Board role', async () => {
  const fin = await signIn('finance@board.test');
  const self = await fin.call('PUT', '/api/admin/sub-role', { userId: 'usr-t-finance', subRole: 'super_admin' });
  assert.equal(self.status, 403);
  const ask = await fin.call('POST', '/api/admin/subrole/elevation', { toRole: 'super_admin', statutoryReason: 'I would like full access please' });
  assert.equal(ask.status, 403);
  assert.equal((await fin.call('GET', '/api/admin/practitioners')).status, 403, 'still no registry access');
  // the old way of saying "I am super_admin" in a request body no longer does anything
  assert.equal((await fin.call('PUT', '/api/admin/sub-role', { subRole: 'super_admin' })).status, 403);
});

test('an elevation lease needs a written reason, works for its own role only, and can be ended', async () => {
  const fin = await signIn('finance@board.test');
  const noReason = await fin.call('POST', '/api/admin/subrole/elevation', { toRole: 'registrar', statutoryReason: 'short' });
  assert.equal(noReason.status, 400);
  assert.equal((await fin.call('GET', '/api/admin/practitioners')).status, 403);

  const ok = await fin.call('POST', '/api/admin/subrole/elevation', { toRole: 'registrar', statutoryReason: 'Covering the registrar on leave, case MMC-1' });
  assert.equal(ok.status, 200);
  assert.equal((await fin.call('GET', '/api/admin/practitioners')).status, 200, 'lease gives registry access');
  assert.equal((await fin.call('GET', '/api/admin/payouts/overview')).status, 403, 'and takes ops away while it lasts');
  assert.equal((await fin.call('GET', '/api/auth/me')).data.data.user.adminSubRole, 'registrar');

  const back = await fin.call('POST', '/api/admin/subrole/elevation', { toRole: 'finance' });
  assert.equal(back.status, 200);
  assert.equal((await fin.call('GET', '/api/admin/practitioners')).status, 403, 'lease ended');
  assert.equal((await fin.call('GET', '/api/admin/payouts/overview')).status, 200);
});

test('an expired lease no longer counts', async () => {
  const fin = await signIn('finance@board.test');
  await fin.call('POST', '/api/admin/subrole/elevation', { toRole: 'registrar', statutoryReason: 'Covering the registrar, case MMC-2' });
  assert.equal((await fin.call('GET', '/api/admin/practitioners')).status, 200);
  const db = new DatabaseSync(path.join(srv.dir, 'careverified.db'));
  try { db.prepare("UPDATE users SET elevated_until = ? WHERE id = 'usr-t-finance'").run(new Date(Date.now() - 1000).toISOString()); } finally { db.close(); }
  assert.equal((await fin.call('GET', '/api/admin/practitioners')).status, 403);
});

test('only a super-admin assigns Board roles, and never to themselves', async () => {
  const reg = await signIn('registrar@board.test');
  assert.equal((await reg.call('PUT', '/api/admin/sub-role', { userId: 'usr-t-finance', subRole: 'registrar' })).status, 403);

  assert.equal((await superAdmin.call('PUT', '/api/admin/sub-role', { userId: 'usr-demo-admin', subRole: 'finance' })).status, 400, 'not for yourself');
  assert.equal((await superAdmin.call('PUT', '/api/admin/sub-role', { userId: 'usr-t-finance', subRole: 'not-a-role' })).status, 400);
  assert.equal((await superAdmin.call('PUT', '/api/admin/sub-role', { userId: 'usr-nobody', subRole: 'registrar' })).status, 404);

  const fin = await signIn('registrar2@board.test');
  assert.equal((await fin.call('GET', '/api/admin/payouts/overview')).status, 403);
  const set = await superAdmin.call('PUT', '/api/admin/sub-role', { userId: 'usr-t-registrar2', subRole: 'finance' });
  assert.equal(set.status, 200);
  assert.equal((await fin.call('GET', '/api/admin/payouts/overview')).status, 200, 'the new role applies at once');
  assert.equal((await fin.call('GET', '/api/admin/practitioners')).status, 403);
});

test('a sanction needs a second person, whatever role the request claims', async () => {
  const reg = await signIn('registrar@board.test');
  const list = await superAdmin.call('GET', '/api/admin/practitioners');
  assert.equal(list.status, 200);
  const rows = Array.isArray(list.data?.data) ? list.data.data : (list.data?.data?.practitioners ?? list.data?.data?.items ?? []);
  const prof = rows.find((p: any) => p.id);
  assert.ok(prof, 'a practitioner exists to sanction');

  // claiming super_admin in the body does not give the fast path
  const direct = await reg.call('POST', `/api/professionals/${prof.id}/suspend`, { reason: 'test reason', adminSubRole: 'super_admin', requireDualSignoff: true });
  assert.equal(direct.status, 202, 'a registrar still needs a countersignature');

  const init = await reg.call('POST', `/api/professionals/${prof.id}/sanction/initiate`, { reason: 'test reason', adminSubRole: 'super_admin' });
  assert.equal(init.status, 200);
  const id = init.data.data.sanctionId;

  const self = await reg.call('POST', `/api/admin/sanctions/${id}/countersign`, { adminSubRole: 'super_admin' });
  assert.equal(self.status, 403, 'the person who started it cannot sign it off');

  const other = await signIn('finance@board.test');
  assert.equal((await other.call('POST', `/api/admin/sanctions/${id}/countersign`, {})).status, 403, 'finance is not in the registry group');

  const second = await signIn('registrar@board.test').then(async () => {
    addAdmin('usr-t-registrar3', 'registrar3@board.test', 'registrar');
    return signIn('registrar3@board.test');
  });
  assert.equal((await second.call('POST', `/api/admin/sanctions/${id}/countersign`, {})).status, 200, 'a different registrar can');
});
