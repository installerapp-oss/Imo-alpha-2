import type { CallType, Language, MessageKind } from '../../shared/types';
import {
  dismissNativeIncomingCallNotification,
  ensureNativeNotificationPermission,
  isNativeAndroidCapacitor,
  showNativeIncomingCallNotification,
  showNativeMessageNotification,
} from './capacitorScreenBridge';

export interface IncomingCallNotificationParams {
  callId: string;
  callerName: string;
  callType: CallType;
  peerId: string;
  language: Language;
}

export interface MessageNotificationCheckInput {
  senderId: string;
  myUid: string;
  messageKey: string;
  seenKeys: ReadonlySet<string>;
  baselineReady: boolean;
  isPageHidden: boolean;
  activePeerId: string | null;
  peerId: string;
}

let activeWebCallNotification: Notification | null = null;

export function formatIncomingCallNotificationText(
  callerName: string,
  callType: CallType,
  language: Language
): { title: string; body: string } {
  const cleanName = callerName.trim() || 'imo alpha';
  if (language === 'bn') {
    return {
      title: cleanName,
      body:
        callType === 'video'
          ? 'ইনকামিং ভিডিও কল • imo alpha'
          : 'ইনকামিং অডিও কল • imo alpha',
    };
  }
  return {
    title: cleanName,
    body:
      callType === 'video'
        ? 'Incoming video call • imo alpha'
        : 'Incoming audio call • imo alpha',
  };
}

export function formatIncomingMessagePreview(
  kind: MessageKind,
  text: string | undefined,
  language: Language
): string {
  const trimmed = (text || '').trim();
  if (trimmed && kind === 'text') {
    return trimmed.length > 140 ? `${trimmed.slice(0, 140)}...` : trimmed;
  }
  if (kind === 'image') return language === 'bn' ? '📷 ছবি পাঠিয়েছেন' : '📷 Sent a photo';
  if (kind === 'voice') return language === 'bn' ? '🎤 ভয়েস মেসেজ' : '🎤 Voice message';
  if (kind === 'file') {
    const label = trimmed || (language === 'bn' ? 'ফাইল' : 'File');
    return `📎 ${label}`;
  }
  if (kind === 'call_event') {
    return trimmed || (language === 'bn' ? 'মিসড কল' : 'Missed call');
  }
  return trimmed || (language === 'bn' ? 'নতুন মেসেজ' : 'New message');
}

export function shouldShowIncomingMessageNotification(
  input: MessageNotificationCheckInput
): boolean {
  if (!input.baselineReady) return false;
  if (!input.senderId || input.senderId === input.myUid) return false;
  if (!input.messageKey || input.seenKeys.has(input.messageKey)) return false;
  // Show notification if the tab/app is backgrounded OR the user is viewing a different chat
  return input.isPageHidden || input.activePeerId !== input.peerId;
}

export function isPageCurrentlyHidden(): boolean {
  if (typeof document === 'undefined') return false;
  return document.visibilityState === 'hidden' || !document.hasFocus();
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (isNativeAndroidCapacitor()) {
    return ensureNativeNotificationPermission();
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    const result = await Notification.requestPermission();
    return result === 'granted';
  } catch {
    return false;
  }
}

export function showIncomingCallSystemNotification(
  params: IncomingCallNotificationParams
): void {
  const { title, body } = formatIncomingCallNotificationText(
    params.callerName,
    params.callType,
    params.language
  );

  // On native Android APK, delegate to CallMonitorService for full-screen popup + native ringtone
  if (isNativeAndroidCapacitor()) {
    void showNativeIncomingCallNotification({
      callId: params.callId,
      callerName: title,
      isVideo: params.callType === 'video',
      peerId: params.peerId,
    });
    return;
  }

  // On web, pop a persistent high-priority browser notification when tab/window is not focused
  if (
    !isPageCurrentlyHidden() ||
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return;
  }

  try {
    activeWebCallNotification?.close();
    const notif = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/favicon.png',
      tag: `imo-call-${params.callId}`,
      requireInteraction: true,
    });
    notif.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore focus restriction
      }
      notif.close();
    };
    activeWebCallNotification = notif;
  } catch {
    // Browser may block Notification constructor in restricted contexts
  }
}

export function dismissIncomingCallSystemNotification(callId?: string): void {
  if (activeWebCallNotification) {
    try {
      activeWebCallNotification.close();
    } catch {
      // ignore
    }
    activeWebCallNotification = null;
  }
  if (isNativeAndroidCapacitor()) {
    void dismissNativeIncomingCallNotification(callId);
  }
}

export function showIncomingMessageSystemNotification(params: {
  peerId: string;
  senderName: string;
  body: string;
  onClickFocus?: () => void;
}): void {
  if (isNativeAndroidCapacitor()) {
    void showNativeMessageNotification({
      title: params.senderName || 'imo alpha',
      body: params.body,
      peerId: params.peerId,
    });
    return;
  }

  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return;
  }

  try {
    const notif = new Notification(params.senderName || 'imo alpha', {
      body: params.body,
      icon: '/pwa-192x192.png',
      badge: '/favicon.png',
      tag: `imo-msg-${params.peerId}`,
    });
    notif.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore focus restriction
      }
      params.onClickFocus?.();
      notif.close();
    };
  } catch {
    // ignore restricted context errors
  }
}
