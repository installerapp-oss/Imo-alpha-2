import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAdminIncomingScreenLabel,
  canReceiveRemoteScreenShare,
  canShareLocalScreen,
  canShowScreenShareButton,
  resolveInAppCallMediaRole,
  resolveLoginIdentity,
  shouldMirrorLocalPreview,
  shouldSendScreenRoomSignal,
  shouldUseCleanAdminCallView,
} from './singleAppCallRules';

const normalUser = { id: 'p_9661123387458', phone: '+9661123387458' };
const otherUser = { id: 'p_8801711223344', phone: '+8801711223344' };
const adminNusrat = { id: 'admin_9621780102623', phone: '+9621780102623' };
const adminLaboni = { id: 'admin_9621721815747', phone: '+9621721815747' };
const adminIsrat = { id: 'admin_962175657239', phone: '+962175657239' };

test('resolveLoginIdentity maps the 3 permanent Admin numbers to their fixed IDs', () => {
  const r1 = resolveLoginIdentity('01780102623', '9621780102623');
  assert.equal(r1.isAdmin, true);
  assert.equal(r1.uid, 'admin_9621780102623');
  assert.equal(r1.matchedAdmin?.displayName, 'নুসরাত');

  const r2 = resolveLoginIdentity('+9621721815747', '9621721815747');
  assert.equal(r2.isAdmin, true);
  assert.equal(r2.uid, 'admin_9621721815747');

  const r3 = resolveLoginIdentity('0175657239', '962175657239');
  assert.equal(r3.isAdmin, true);
  assert.equal(r3.uid, 'admin_962175657239');

  const regular = resolveLoginIdentity('+9661123387458', '9661123387458');
  assert.equal(regular.isAdmin, false);
  assert.equal(regular.uid, 'p_9661123387458');
  assert.equal(regular.matchedAdmin, null);
});

test('resolveInAppCallMediaRole assigns screen share to User and front camera to Admin', () => {
  assert.equal(resolveInAppCallMediaRole(normalUser, adminNusrat, 'video'), 'user_screen_share');
  assert.equal(resolveInAppCallMediaRole(adminNusrat, normalUser, 'video'), 'admin_camera');
  assert.equal(resolveInAppCallMediaRole(adminLaboni, normalUser, 'video'), 'admin_camera');
  assert.equal(resolveInAppCallMediaRole(normalUser, adminIsrat, 'audio'), 'audio');
  assert.equal(resolveInAppCallMediaRole(adminNusrat, normalUser, 'audio'), 'audio');
  assert.equal(resolveInAppCallMediaRole(normalUser, otherUser, 'video'), 'standard_video');
  assert.equal(resolveInAppCallMediaRole(adminNusrat, adminLaboni, 'video'), 'standard_video');
});

test('screen share is strictly one-way from regular user to admin only', () => {
  // Regular user <-> Admin (both directions resolve the same role pair)
  assert.equal(canShareLocalScreen('user_screen_share'), true);
  assert.equal(canReceiveRemoteScreenShare('user_screen_share'), false);
  assert.equal(canShowScreenShareButton('user_screen_share', true), true);
  assert.equal(canShowScreenShareButton('user_screen_share', false), false);
  assert.equal(shouldSendScreenRoomSignal(normalUser, adminNusrat, 'video', 'ABC234'), true);

  // Admin can NEVER share screen or send screen-room signal, only receive user's screen
  assert.equal(canShareLocalScreen('admin_camera'), false);
  assert.equal(canReceiveRemoteScreenShare('admin_camera'), true);
  assert.equal(canShowScreenShareButton('admin_camera', true), false);
  assert.equal(shouldSendScreenRoomSignal(adminNusrat, normalUser, 'video', 'ABC234'), false);

  // Regular user <-> Regular user: NO screen share at all
  assert.equal(canShareLocalScreen('standard_video'), false);
  assert.equal(canReceiveRemoteScreenShare('standard_video'), false);
  assert.equal(canShowScreenShareButton('standard_video', true), false);
  assert.equal(shouldSendScreenRoomSignal(normalUser, otherUser, 'video', 'ABC234'), false);

  // Admin <-> Admin: NO screen share at all
  assert.equal(shouldSendScreenRoomSignal(adminNusrat, adminLaboni, 'video', 'ABC234'), false);

  // Audio calls: NO screen share at all
  assert.equal(canShareLocalScreen('audio'), false);
  assert.equal(canReceiveRemoteScreenShare('audio'), false);
  assert.equal(canShowScreenShareButton('audio', true), false);
  assert.equal(shouldSendScreenRoomSignal(normalUser, adminNusrat, 'audio', 'ABC234'), false);
});

test('clean admin call view and preview mirroring rules', () => {
  assert.equal(shouldUseCleanAdminCallView('admin_camera'), true);
  assert.equal(shouldUseCleanAdminCallView('user_screen_share'), false);
  assert.equal(shouldUseCleanAdminCallView('standard_video'), false);

  assert.equal(shouldMirrorLocalPreview('admin_camera', false), true);
  assert.equal(shouldMirrorLocalPreview('standard_video', false), true);
  assert.equal(shouldMirrorLocalPreview('standard_video', true), false);
  assert.equal(shouldMirrorLocalPreview('user_screen_share', false), false);

  assert.equal(buildAdminIncomingScreenLabel(true, 'bn'), '');
  assert.ok(buildAdminIncomingScreenLabel(false, 'bn').length > 0);
});
