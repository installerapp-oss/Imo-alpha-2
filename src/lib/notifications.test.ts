import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatIncomingCallNotificationText,
  formatIncomingMessagePreview,
  shouldShowIncomingMessageNotification,
} from './notifications';

test('formatIncomingCallNotificationText formats audio and video labels in bn and en', () => {
  const bnVideo = formatIncomingCallNotificationText('নুসরাত', 'video', 'bn');
  assert.equal(bnVideo.title, 'নুসরাত');
  assert.match(bnVideo.body, /ভিডিও কল/);

  const enAudio = formatIncomingCallNotificationText('Tariq', 'audio', 'en');
  assert.equal(enAudio.title, 'Tariq');
  assert.match(enAudio.body, /audio call/i);
});

test('formatIncomingMessagePreview summarizes text, photo, voice, and file messages', () => {
  assert.equal(formatIncomingMessagePreview('text', 'Hello!', 'en'), 'Hello!');
  assert.match(formatIncomingMessagePreview('image', '', 'bn'), /ছবি/);
  assert.match(formatIncomingMessagePreview('voice', '', 'en'), /Voice message/);
  assert.equal(formatIncomingMessagePreview('file', 'report.pdf', 'en'), '📎 report.pdf');
});

test('shouldShowIncomingMessageNotification suppresses baseline, own messages, duplicates, and active visible chat', () => {
  const seen = new Set<string>(['conv1:100']);

  // Initial load baseline suppresses old messages
  assert.equal(
    shouldShowIncomingMessageNotification({
      senderId: 'peer_1',
      myUid: 'me_1',
      messageKey: 'conv1:200',
      seenKeys: seen,
      baselineReady: false,
      isPageHidden: true,
      activePeerId: null,
      peerId: 'peer_1',
    }),
    false
  );

  // Own message never notifies
  assert.equal(
    shouldShowIncomingMessageNotification({
      senderId: 'me_1',
      myUid: 'me_1',
      messageKey: 'conv1:200',
      seenKeys: seen,
      baselineReady: true,
      isPageHidden: true,
      activePeerId: null,
      peerId: 'peer_1',
    }),
    false
  );

  // Duplicate message key never notifies twice
  assert.equal(
    shouldShowIncomingMessageNotification({
      senderId: 'peer_1',
      myUid: 'me_1',
      messageKey: 'conv1:100',
      seenKeys: seen,
      baselineReady: true,
      isPageHidden: true,
      activePeerId: null,
      peerId: 'peer_1',
    }),
    false
  );

  // Visible active chat does not pop notification
  assert.equal(
    shouldShowIncomingMessageNotification({
      senderId: 'peer_1',
      myUid: 'me_1',
      messageKey: 'conv1:200',
      seenKeys: seen,
      baselineReady: true,
      isPageHidden: false,
      activePeerId: 'peer_1',
      peerId: 'peer_1',
    }),
    false
  );

  // Backgrounded tab notifies even for active peer
  assert.equal(
    shouldShowIncomingMessageNotification({
      senderId: 'peer_1',
      myUid: 'me_1',
      messageKey: 'conv1:200',
      seenKeys: seen,
      baselineReady: true,
      isPageHidden: true,
      activePeerId: 'peer_1',
      peerId: 'peer_1',
    }),
    true
  );

  // Visible tab with a different chat open notifies
  assert.equal(
    shouldShowIncomingMessageNotification({
      senderId: 'peer_2',
      myUid: 'me_1',
      messageKey: 'conv2:200',
      seenKeys: seen,
      baselineReady: true,
      isPageHidden: false,
      activePeerId: 'peer_1',
      peerId: 'peer_2',
    }),
    true
  );
});
