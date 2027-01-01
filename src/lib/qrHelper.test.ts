import assert from 'node:assert/strict';
import test from 'node:test';
import { buildProfileQrAddUrl, parseProfileQrPayload } from './qrHelper';

test('buildProfileQrAddUrl generates a public phone-free add link', () => {
  assert.equal(
    buildProfileQrAddUrl('https://imo-alpha.onrender.com/', 'p_8801712345678', 'perm_ab12'),
    'https://imo-alpha.onrender.com/?add=p_8801712345678&qr=perm_ab12'
  );
  assert.equal(
    buildProfileQrAddUrl('https://imo-alpha.onrender.com', 'admin_9621780102623'),
    'https://imo-alpha.onrender.com/?add=admin_9621780102623'
  );
});

test('parseProfileQrPayload handles add-by-id, raw id, room, and call links', () => {
  assert.deepEqual(
    parseProfileQrPayload('https://imo-alpha.onrender.com/?add=p_8801712345678&qr=perm_1'),
    { kind: 'user_id', value: 'p_8801712345678' }
  );
  assert.deepEqual(parseProfileQrPayload('admin_9621780102623'), {
    kind: 'user_id',
    value: 'admin_9621780102623',
  });
  assert.deepEqual(parseProfileQrPayload('https://imo-alpha.onrender.com/?room=upxqgh'), {
    kind: 'room',
    value: 'UPXQGH',
  });
  assert.deepEqual(parseProfileQrPayload('https://imo-alpha.onrender.com/?call=%2B8801712345678'), {
    kind: 'phone',
    value: '+8801712345678',
  });
  assert.equal(parseProfileQrPayload('not a link'), null);
  assert.equal(parseProfileQrPayload(''), null);
});
