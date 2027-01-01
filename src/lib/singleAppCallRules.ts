import type { CallType, UserProfile } from '../../shared/types';
import {
  findAdminProfileByPhone,
  isAdminProfilePeer,
  type PermanentAdminProfileDef,
} from './adminProfiles';

export type InAppCallMediaRole =
  | 'audio'
  | 'user_screen_share'
  | 'admin_camera'
  | 'standard_video';

export interface ResolvedLoginIdentity {
  uid: string;
  isAdmin: boolean;
  matchedAdmin: PermanentAdminProfileDef | null;
}

/**
 * Resolves whether a phone number entering the app logs into one of the 3
 * permanent Admin profiles or a regular verified phone account.
 */
export function resolveLoginIdentity(
  rawPhone: string,
  phoneKey: string
): ResolvedLoginIdentity {
  const matchedAdmin = findAdminProfileByPhone(rawPhone);
  if (matchedAdmin) {
    return {
      uid: matchedAdmin.id,
      isAdmin: true,
      matchedAdmin,
    };
  }
  return {
    uid: `p_${phoneKey}`,
    isAdmin: false,
    matchedAdmin: null,
  };
}

/**
 * Determines media direction inside the unified single-app call engine:
 * - Normal user <-> Admin video call: user shares screen, admin sends front camera.
 * - Audio call: standard two-way voice.
 * - Normal user <-> normal user video call: standard two-way camera.
 */
export function resolveInAppCallMediaRole(
  me: Pick<UserProfile, 'id' | 'phone'> | null | undefined,
  peer: Pick<UserProfile, 'id' | 'phone'> | null | undefined,
  callType: CallType
): InAppCallMediaRole {
  if (callType !== 'video') return 'audio';
  const meIsAdmin = isAdminProfilePeer(me);
  const peerIsAdmin = isAdminProfilePeer(peer);
  if (!meIsAdmin && peerIsAdmin) return 'user_screen_share';
  if (meIsAdmin && !peerIsAdmin) return 'admin_camera';
  return 'standard_video';
}

export function shouldUseCleanAdminCallView(
  mediaRole: InAppCallMediaRole
): boolean {
  return mediaRole === 'admin_camera';
}

/**
 * Only a regular user in a video call with an Admin may capture/share their
 * phone screen. Admins, regular-to-regular calls, admin-to-admin calls, and
 * audio calls are strictly blocked from screen sharing.
 */
export function canShareLocalScreen(mediaRole: InAppCallMediaRole): boolean {
  return mediaRole === 'user_screen_share';
}

/**
 * Only an Admin in a video call with a regular user may receive and display
 * a remote shared-screen stream. Regular users never receive an Admin's screen.
 */
export function canReceiveRemoteScreenShare(
  mediaRole: InAppCallMediaRole
): boolean {
  return mediaRole === 'admin_camera';
}

export function canShowScreenShareButton(
  mediaRole: InAppCallMediaRole,
  supportsScreenShare: boolean
): boolean {
  return canShareLocalScreen(mediaRole) && supportsScreenShare;
}

export function shouldSendScreenRoomSignal(
  me: Pick<UserProfile, 'id' | 'phone'> | null | undefined,
  peer: Pick<UserProfile, 'id' | 'phone'> | null | undefined,
  callType: CallType,
  roomCode: string
): boolean {
  if (!roomCode.trim()) return false;
  return canShareLocalScreen(resolveInAppCallMediaRole(me, peer, callType));
}

export function shouldMirrorLocalPreview(
  mediaRole: InAppCallMediaRole,
  screenSharing: boolean
): boolean {
  if (screenSharing) return false;
  if (mediaRole === 'user_screen_share') return false;
  return true;
}

export function buildAdminIncomingScreenLabel(
  remoteScreenActive: boolean,
  language: 'en' | 'bn'
): string {
  if (remoteScreenActive) return '';
  return language === 'bn'
    ? 'ব্যবহারকারীর স্ক্রিন শেয়ার সংযুক্ত হচ্ছে...'
    : 'Connecting live screen share...';
}
