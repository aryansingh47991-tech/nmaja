export type AppScreen =
  | 'welcome'
  | 'auth'
  | 'age-gate'
  | 'create-profile'
  | 'discover'
  | 'likes'
  | 'matches'
  | 'chat'
  | 'profile'
  | 'edit-profile'
  | 'notifications'
  | 'settings'
  | 'support'
  | 'admin';

export const VALIDATION_LIMITS = {
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 40,
  USERNAME_MIN: 3,
  USERNAME_MAX: 24,
  USERNAME_REGEX: /^[a-z0-9_]+$/,
  BIO_MAX: 320,
  VIBE_PROMPT_MAX: 140,
  CITY_MAX: 60,
  MIN_AGE: 18,
  MAX_AGE: 100,
  MAX_PHOTOS: 6,
  MAX_INTERESTS: 10,
  MESSAGE_MAX: 1000,
  REPORT_DETAILS_MIN: 10,
  REPORT_DETAILS_MAX: 500,
} as const;

export interface PublicUserProfile {
  uid: string;
  displayName: string;
  username: string;
  bio: string;
  vibePrompt: string;
  age: number;
  isAdultVerified: boolean;
  isAiProfile: boolean;
  avatarUrl: string;
  photos: string[];
  interests: string[];
  city: string;
  showLocation: boolean;
  discoverable: boolean;
  isOnline: boolean;
  lastActiveAt?: unknown;
  accountStatus: 'active' | 'suspended';
  suspensionReason: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isDemo?: boolean;
  likedCurrentUser?: boolean;
  localLastActiveMs?: number;
}

export interface PrivateUserAccount {
  uid: string;
  email: string;
  birthYear: number;
  isAdultVerified: boolean;
  adultCertifiedAt?: unknown;
  showLocation: boolean;
  showOnlineStatus: boolean;
  discoverable: boolean;
  readReceipts: boolean;
  pushEnabled: boolean;
  fcmToken: string;
  minAgePreference: number;
  maxAgePreference: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DiscoveryLike {
  id: string;
  fromUid: string;
  toUid: string;
  action: 'like' | 'pass';
  createdAt?: unknown;
}

export interface MutualMatch {
  id: string;
  userA: string;
  userB: string;
  participants: string[];
  status: 'active' | 'unmatched';
  lastMessageText: string;
  lastMessageSenderId: string;
  unreadByA: number;
  unreadByB: number;
  typingUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  partnerProfile?: PublicUserProfile;
  userAProfile?: PublicUserProfile;
  userBProfile?: PublicUserProfile;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  senderId: string;
  type: 'text' | 'image' | 'voice';
  text: string;
  mediaUrl: string;
  audioDurationSec: number;
  readBy: string[];
  createdAt?: unknown;
  localTimestampMs?: number;
  deliveryStatus?: 'queued' | 'sending' | 'sent' | 'failed';
}

export interface UserNotification {
  id: string;
  recipientUid: string;
  actorUid: string;
  type: 'match' | 'like' | 'message' | 'safety' | 'support';
  title: string;
  body: string;
  relatedId: string;
  read: boolean;
  createdAt?: unknown;
  localTimestampMs?: number;
}

export interface UserBlock {
  blockerUid: string;
  blockedUid: string;
  reason: string;
  createdAt?: unknown;
}

export type ReportCategory =
  | 'harassment'
  | 'underage'
  | 'spam'
  | 'inappropriate'
  | 'fake_profile';

export interface SafetyReport {
  id: string;
  reporterUid: string;
  reportedUid: string;
  category: ReportCategory;
  details: string;
  reportedMessageExcerpt: string;
  status: 'submitted' | 'reviewed' | 'action_taken';
  createdAt?: unknown;
  localTimestampMs?: number;
}

export interface SupportThread {
  uid: string;
  userName: string;
  userUsername: string;
  userAvatar: string;
  status: 'open' | 'resolved';
  lastMessageText: string;
  lastSenderRole: 'user' | 'support';
  unreadByAdmin: number;
  unreadByUser: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  localUpdatedMs?: number;
}

export interface SupportMessage {
  id: string;
  threadUid: string;
  senderUid: string;
  senderRole: 'user' | 'support';
  senderName: string;
  text: string;
  createdAt?: unknown;
  localTimestampMs?: number;
}

export interface AdminConfigStatus {
  setupComplete: boolean;
  adminEmail: string;
  updatedAt?: unknown;
}
