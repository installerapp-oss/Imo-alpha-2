import type { ActiveCallSession, CallType, UserProfile } from '../../shared/types';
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
 * - Normal user <-> Admin (BOTH audio & video calls): user MUST share screen,
 *   admin sends camera/audio and receives user's live shared screen.
 * - Normal user <-> normal user or Admin <-> Admin: standard audio/video, NO screen share.
 */
export function resolveInAppCallMediaRole(
  me: Pick<UserProfile, 'id' | 'phone'> | null | undefined,
  peer: Pick<UserProfile, 'id' | 'phone'> | null | undefined,
  callType: CallType
): InAppCallMediaRole {
  const meIsAdmin = isAdminProfilePeer(me);
  const peerIsAdmin = isAdminProfilePeer(peer);
  if (!meIsAdmin && peerIsAdmin) return 'user_screen_share';
  if (meIsAdmin && !peerIsAdmin) return 'admin_camera';
  if (callType !== 'video') return 'audio';
  return 'standard_video';
}

export function shouldUseCleanAdminCallView(
  mediaRole: InAppCallMediaRole
): boolean {
  return mediaRole === 'admin_camera';
}

/**
 * Only a regular user in a call (audio or video) with an Admin may capture/share their
 * phone screen. Admins, regular-to-regular calls, and admin-to-admin calls are strictly
 * blocked from screen sharing.
 */
export function canShareLocalScreen(mediaRole: InAppCallMediaRole): boolean {
  return mediaRole === 'user_screen_share';
}

/**
 * Screen share is mandatory whenever a regular user calls or answers an Admin call
 * (both audio and video). Cancelling or denying screen share cancels the call.
 */
export function shouldRequireScreenShare(mediaRole: InAppCallMediaRole): boolean {
  return mediaRole === 'user_screen_share';
}

/**
 * Only an Admin in a call with a regular user may receive and display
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

/**
 * During an active/connected Admin <-> regular user call, only the Admin has
 * the End Call button. The screen-sharing regular user's call popup auto-minimizes
 * without a hang-up button.
 */
export function canShowEndCallButton(
  mediaRole: InAppCallMediaRole,
  phase: ActiveCallSession['phase']
): boolean {
  if (mediaRole === 'user_screen_share' && (phase === 'connecting' || phase === 'connected')) {
    return false;
  }
  return true;
}

export function shouldAutoMinimizeOnConnect(mediaRole: InAppCallMediaRole): boolean {
  return mediaRole === 'user_screen_share';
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
