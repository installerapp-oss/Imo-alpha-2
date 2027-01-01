import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

let initialized = false;

export const PUBLIC_APP_ORIGIN = 'https://imo-alpha.onrender.com';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

function isLocalOrigin(origin: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) || /^capacitor:/i.test(origin);
}

export function getBackendOrigin(): string {
  const configured = (import.meta.env.VITE_SERVER_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (typeof window !== 'undefined' && window.location) {
    if (!isLocalOrigin(window.location.origin)) {
      return window.location.origin;
    }
    return PUBLIC_APP_ORIGIN;
  }
  return PUBLIC_APP_ORIGIN;
}

/**
 * Public web origin used for shareable Call Room links, personal invite links,
 * and Profile QR links so links copied from inside the Capacitor Android APK
 * never contain https://localhost.
 */
export function getPublicAppOrigin(): string {
  const configured = (import.meta.env.VITE_SERVER_URL || '').trim().replace(/\/+$/, '');
  if (configured && !isLocalOrigin(configured)) return configured;
  if (typeof window !== 'undefined' && window.location) {
    const origin = window.location.origin;
    if (!isLocalOrigin(origin)) return origin;
  }
  return PUBLIC_APP_ORIGIN;
}

export function getReleaseApkUrl(): string {
  const configured = (import.meta.env.VITE_RELEASE_APK_URL || '').trim();
  if (configured) return configured;
  return `${getPublicAppOrigin()}/release.apk`;
}

export function resolveMediaUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  if (/^(https?:|blob:|data:)/i.test(rawUrl)) return rawUrl;
  if (rawUrl.startsWith('/')) {
    const origin = getBackendOrigin();
    return origin ? `${origin}${rawUrl}` : rawUrl;
  }
  return rawUrl;
}

export function getWebSocketUrl(): string {
  const configured = (import.meta.env.VITE_SERVER_URL || '').trim().replace(/\/+$/, '');
  if (configured) {
    const wsBase = configured.replace(/^http/i, 'ws');
    return `${wsBase}/ws`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

export function initCapacitorNative(): void {
  if (initialized || !Capacitor.isNativePlatform()) return;
  initialized = true;

  StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  StatusBar.setStyle({ style: Style.Light }).catch(() => {});
  StatusBar.setBackgroundColor({ color: '#FFFFFF' }).catch(() => {});

  CapApp.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) {
      window.history.back();
    } else {
      void CapApp.minimizeApp();
    }
  }).catch(() => {});
}
