// A pharmacy licence belongs to one premises: the board can't record the same licence for two pharmacies,
// and a pharmacist registered at two pharmacies is flagged so the board can check it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN_EMAIL, ADMIN_PASSWORD, startTestServer, type Client, type TestServer } from './helpers/server';

let srv: TestServer;
let admin: Client;

before(async () => {
  srv = await startTestServer();
  admin = srv.client();
  const r = await admin.login(ADMIN_EMAIL, ADMIN_PASSWORD, 'admin');
  assert.equal(r.status, 200, JSON.stringify(r.data));
});
after(async () => { await srv?.stop(); });

const future = '2031-06-30';
const verify = (id: string, licenceNumber: string, pharmacistRegNo: string) =>
  admin.call('POST', `/api/admin/pharmacies/${id}/verification`, {
    licenceNumber, pharmacistName: 'Test Pharmacist', pharmacistRegNo,
    licenceExpiry: future, pharmacistApcExpiry: future, registryReference: 'Test register check', confirmed: true,
  });
const add = async (name: string) => {
  const r = await admin.call('POST', '/api/admin/pharmacies', { name, address: '1 Jalan Ujian, Kuala Lumpur' });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return (r.data as any).data.id as string;
};

test('a licence number already held by another pharmacy is refused, whatever its case or spacing', async () => {
  const a = await add('Licence Test Pharmacy A');
  const b = await add('Licence Test Pharmacy B');
  assert.equal((await verify(a, 'TEST-LIC-7001', 'TEST-RPH-7001')).status, 200);

  const clash = await verify(b, '  test-lic-7001 ', 'TEST-RPH-7002');
  assert.equal(clash.status, 409);
  assert.match(String((clash.data as any).message), /Licence Test Pharmacy A/);

  // Re-verifying the same pharmacy with its own licence (a renewal) still works.
  assert.equal((await verify(a, 'TEST-LIC-7001', 'TEST-RPH-7001')).status, 200);
  assert.equal((await verify(b, 'TEST-LIC-7002', 'TEST-RPH-7002')).status, 200);
});

test('a pharmacist registered at two pharmacies is allowed but flagged on both', async () => {
  const c = await add('Shared Pharmacist C');
  const d = await add('Shared Pharmacist D');
  assert.equal((await verify(c, 'TEST-LIC-7101', 'TEST-RPH-7100')).status, 200);
  assert.equal((await verify(d, 'TEST-LIC-7102', 'TEST-RPH-7100')).status, 200);

  const sum = (await admin.call('GET', '/api/admin/pharmacies/summary')).data as any;
  assert.deepEqual(sum.data[c].sharedWith, [{ id: d, name: 'Shared Pharmacist D', field: 'pharmacist' }]);
  assert.deepEqual(sum.data[d].sharedWith, [{ id: c, name: 'Shared Pharmacist C', field: 'pharmacist' }]);
});
