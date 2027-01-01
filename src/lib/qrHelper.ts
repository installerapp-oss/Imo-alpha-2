export interface ParsedProfileQr {
  kind: 'user_id' | 'phone' | 'room';
  value: string;
}

/**
 * Parses a scanned/pasted imo alpha QR payload or link into an actionable target:
 * - `?add=<userId>` -> add contact directly by user ID without requiring phone number
 * - `?call=<phone>` -> add/call user by phone number
 * - `?room=<code>` -> join call room
 * - raw `p_...` / `admin_...` -> treat as direct user ID
 */
export function parseProfileQrPayload(raw: string): ParsedProfileQr | null {
  const text = raw.trim();
  if (!text) return null;

  if (/^https?:\/\//i.test(text) || text.startsWith('/?') || text.startsWith('?')) {
    try {
      const url = new URL(text.startsWith('http') ? text : `https://imo-alpha.onrender.com${text.startsWith('/') ? '' : '/'}${text}`);
      const addId = url.searchParams.get('add')?.trim();
      if (addId && /^[a-zA-Z0-9_-]{4,64}$/.test(addId)) {
        return { kind: 'user_id', value: addId };
      }
      const roomCode = url.searchParams.get('room')?.trim();
      if (roomCode && /^[a-zA-Z0-9]{4,12}$/.test(roomCode)) {
        return { kind: 'room', value: roomCode.toUpperCase() };
      }
      const callPhone = url.searchParams.get('call')?.trim();
      if (callPhone && callPhone.replace(/\D/g, '').length >= 6) {
        return { kind: 'phone', value: callPhone };
      }
    } catch {
      return null;
    }
  }

  if (/^(p|admin|u)_[a-zA-Z0-9_-]{4,60}$/.test(text)) {
    return { kind: 'user_id', value: text };
  }

  return null;
}

export function buildProfileQrAddUrl(origin: string, userId: string, token?: string): string {
  const base = origin.trim().replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('add', userId);
  if (token) params.set('qr', token);
  return `${base}/?${params.toString()}`;
}
