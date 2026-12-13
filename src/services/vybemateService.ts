import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { deleteUser, User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ChatMessage,
  MutualMatch,
  PrivateUserAccount,
  PublicUserProfile,
  ReportCategory,
  UserBlock,
  UserNotification,
  VALIDATION_LIMITS,
} from '../types/vybemate';

export function buildMatchId(uid1: string, uid2: string): {
  matchId: string;
  userA: string;
  userB: string;
} {
  const [userA, userB] = uid1 < uid2 ? [uid1, uid2] : [uid2, uid1];
  return { matchId: `${userA}_${userB}`, userA, userB };
}

export async function getUserProfile(uid: string): Promise<PublicUserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as PublicUserProfile;
    return {
      ...raw,
      isAiProfile: Boolean(raw.isAiProfile),
      isOnline: Boolean(raw.isOnline),
      accountStatus: raw.accountStatus || 'active',
      suspensionReason: raw.suspensionReason || '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getPrivateAccount(uid: string): Promise<PrivateUserAccount | null> {
  const path = `userPrivate/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userPrivate', uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as PrivateUserAccount;
    return {
      ...raw,
      pushEnabled: Boolean(raw.pushEnabled),
      fcmToken: raw.fcmToken || '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkUsernameAvailable(
  username: string,
  currentUid?: string
): Promise<boolean> {
  const clean = username.trim().toLowerCase();
  if (
    clean.length < VALIDATION_LIMITS.USERNAME_MIN ||
    clean.length > VALIDATION_LIMITS.USERNAME_MAX ||
    !VALIDATION_LIMITS.USERNAME_REGEX.test(clean)
  ) {
    return false;
  }
  const path = `usernames/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', clean));
    if (!snap.exists()) return true;
    const data = snap.data() as { uid: string };
    return Boolean(currentUid && data.uid === currentUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createCompleteProfile(params: {
  uid: string;
  email: string;
  birthYear: number;
  age: number;
  displayName: string;
  username: string;
  bio: string;
  vibePrompt: string;
  avatarUrl: string;
  photos: string[];
  interests: string[];
  city: string;
  showLocation: boolean;
}): Promise<{ publicProfile: PublicUserProfile; privateAccount: PrivateUserAccount }> {
  const batch = writeBatch(db);
  const now = serverTimestamp();

  const publicData: PublicUserProfile = {
    uid: params.uid,
    displayName: params.displayName.trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
    username: params.username.trim().toLowerCase().slice(0, VALIDATION_LIMITS.USERNAME_MAX),
    bio: params.bio.trim().slice(0, VALIDATION_LIMITS.BIO_MAX),
    vibePrompt: params.vibePrompt.trim().slice(0, VALIDATION_LIMITS.VIBE_PROMPT_MAX),
    age: Math.max(VALIDATION_LIMITS.MIN_AGE, Math.min(VALIDATION_LIMITS.MAX_AGE, Math.round(params.age))),
    isAdultVerified: true,
    isAiProfile: false,
    avatarUrl: params.avatarUrl.slice(0, 2048),
    photos: params.photos.slice(0, VALIDATION_LIMITS.MAX_PHOTOS).map((u) => u.slice(0, 2048)),
    interests: params.interests.slice(0, VALIDATION_LIMITS.MAX_INTERESTS).map((i) => i.slice(0, 40)),
    city: params.city.trim().slice(0, VALIDATION_LIMITS.CITY_MAX),
    showLocation: params.showLocation,
    discoverable: true,
    isOnline: true,
    lastActiveAt: now,
    accountStatus: 'active',
    suspensionReason: '',
    createdAt: now,
    updatedAt: now,
  };

  const privateData: PrivateUserAccount = {
    uid: params.uid,
    email: params.email.slice(0, 254),
    birthYear: params.birthYear,
    isAdultVerified: true,
    adultCertifiedAt: now,
    showLocation: params.showLocation,
    showOnlineStatus: true,
    discoverable: true,
    readReceipts: true,
    pushEnabled: false,
    fcmToken: '',
    minAgePreference: 18,
    maxAgePreference: 55,
    createdAt: now,
    updatedAt: now,
  };

  batch.set(doc(db, 'usernames', publicData.username), {
    uid: params.uid,
    username: publicData.username,
    createdAt: now,
  });
  batch.set(doc(db, 'users', params.uid), publicData);
  batch.set(doc(db, 'userPrivate', params.uid), privateData);

  try {
    await batch.commit();
    return { publicProfile: publicData, privateAccount: privateData };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  previousUsername: string,
  updates: {
    displayName: string;
    username: string;
    bio: string;
    vibePrompt: string;
    avatarUrl: string;
    photos: string[];
    interests: string[];
    city: string;
    showLocation: boolean;
    discoverable: boolean;
  }
): Promise<void> {
  const nextUsername = updates.username.trim().toLowerCase().slice(0, VALIDATION_LIMITS.USERNAME_MAX);
  const now = serverTimestamp();

  try {
    const batch = writeBatch(db);
    if (nextUsername !== previousUsername) {
      batch.delete(doc(db, 'usernames', previousUsername));
      batch.set(doc(db, 'usernames', nextUsername), {
        uid,
        username: nextUsername,
        createdAt: now,
      });
    }

    batch.update(doc(db, 'users', uid), {
      displayName: updates.displayName.trim().slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      username: nextUsername,
      bio: updates.bio.trim().slice(0, VALIDATION_LIMITS.BIO_MAX),
      vibePrompt: updates.vibePrompt.trim().slice(0, VALIDATION_LIMITS.VIBE_PROMPT_MAX),
      avatarUrl: updates.avatarUrl.slice(0, 2048),
      photos: updates.photos.slice(0, VALIDATION_LIMITS.MAX_PHOTOS).map((u) => u.slice(0, 2048)),
      interests: updates.interests.slice(0, VALIDATION_LIMITS.MAX_INTERESTS).map((i) => i.slice(0, 40)),
      city: updates.city.trim().slice(0, VALIDATION_LIMITS.CITY_MAX),
      showLocation: updates.showLocation,
      discoverable: updates.discoverable,
      isOnline: true,
      lastActiveAt: now,
      accountStatus: 'active',
      suspensionReason: '',
      isAiProfile: false,
      updatedAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserPresence(uid: string, isOnline: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      isOnline,
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking presence update
  }
}

export async function updatePrivacySettings(
  uid: string,
  settings: {
    showLocation: boolean;
    showOnlineStatus: boolean;
    discoverable: boolean;
    readReceipts: boolean;
    minAgePreference: number;
    maxAgePreference: number;
  }
): Promise<void> {
  const now = serverTimestamp();
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'userPrivate', uid), {
      showLocation: settings.showLocation,
      showOnlineStatus: settings.showOnlineStatus,
      discoverable: settings.discoverable,
      readReceipts: settings.readReceipts,
      minAgePreference: settings.minAgePreference,
      maxAgePreference: settings.maxAgePreference,
      updatedAt: now,
    });
    batch.update(doc(db, 'users', uid), {
      showLocation: settings.showLocation,
      discoverable: settings.discoverable,
      isOnline: settings.showOnlineStatus,
      lastActiveAt: now,
      updatedAt: now,
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `userPrivate/${uid}`);
  }
}

export async function updatePushSettings(
  uid: string,
  pushEnabled: boolean,
  fcmToken: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'userPrivate', uid), {
      pushEnabled,
      fcmToken: fcmToken.slice(0, 512),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `userPrivate/${uid}`);
  }
}

export async function fetchDiscoverProfiles(currentUid: string): Promise<PublicUserProfile[]> {
  try {
    const q = query(
      collection(db, 'users'),
      where('isAdultVerified', '==', true),
      where('discoverable', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PublicUserProfile)
      .filter((p) => p.uid !== currentUid && p.accountStatus !== 'suspended');
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function recordDiscoveryAction(
  fromUid: string,
  toUid: string,
  action: 'like' | 'pass',
  fromDisplayName: string
): Promise<{ matched: boolean; matchId: string | null }> {
  const likeId = `${fromUid}_${toUid}`;
  const reverseLikeId = `${toUid}_${fromUid}`;

  try {
    let isMutual = false;
    if (action === 'like') {
      const reverseSnap = await getDoc(doc(db, 'likes', reverseLikeId));
      if (reverseSnap.exists() && (reverseSnap.data() as { action: string }).action === 'like') {
        isMutual = true;
      }
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'likes', likeId), {
      fromUid,
      toUid,
      action,
      createdAt: now,
    });

    let createdMatchId: string | null = null;

    if (isMutual) {
      const { matchId, userA, userB } = buildMatchId(fromUid, toUid);
      const existingMatchSnap = await getDoc(doc(db, 'matches', matchId));
      if (!existingMatchSnap.exists()) {
        batch.set(doc(db, 'matches', matchId), {
          userA,
          userB,
          participants: [userA, userB],
          status: 'active',
          lastMessageText: '',
          lastMessageSenderId: '',
          unreadByA: 0,
          unreadByB: 0,
          typingUid: '',
          createdAt: now,
          updatedAt: now,
        });
      }
      createdMatchId = matchId;
    }

    await batch.commit();

    if (isMutual && createdMatchId) {
      const notifId = `match_${createdMatchId}_${fromUid}`;
      await setDoc(doc(db, 'notifications', notifId), {
        recipientUid: toUid,
        actorUid: fromUid,
        type: 'match',
        title: 'New Mutual Match',
        body: `You and ${fromDisplayName} liked each other. Say hello!`,
        relatedId: createdMatchId,
        read: false,
        createdAt: serverTimestamp(),
      });
    } else if (action === 'like') {
      const notifId = `like_${fromUid}_${toUid}`;
      await setDoc(doc(db, 'notifications', notifId), {
        recipientUid: toUid,
        actorUid: fromUid,
        type: 'like',
        title: 'Someone liked your vibe',
        body: `${fromDisplayName} liked your profile.`,
        relatedId: fromUid,
        read: false,
        createdAt: serverTimestamp(),
      });
    }

    return { matched: isMutual, matchId: createdMatchId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `likes/${likeId}`);
  }
}

export async function sendChatMessage(params: {
  match: MutualMatch;
  senderUid: string;
  senderName: string;
  type: 'text' | 'image' | 'voice';
  text: string;
  mediaUrl?: string;
  audioDurationSec?: number;
}): Promise<void> {
  const { match, senderUid, senderName, type, text, mediaUrl = '', audioDurationSec = 0 } = params;
  const msgRef = doc(collection(db, 'matches', match.id, 'messages'));
  const now = serverTimestamp();

  const recipientUid = match.userA === senderUid ? match.userB : match.userA;
  const unreadPatch =
    match.userA === senderUid
      ? { unreadByB: increment(1) }
      : { unreadByA: increment(1) };

  const previewText =
    type === 'image'
      ? 'Shared a photo'
      : type === 'voice'
        ? `Voice message (${Math.max(1, Math.round(audioDurationSec))}s)`
        : text.trim().slice(0, 240);

  try {
    const batch = writeBatch(db);
    batch.set(msgRef, {
      matchId: match.id,
      senderId: senderUid,
      type,
      text: text.trim().slice(0, VALIDATION_LIMITS.MESSAGE_MAX),
      mediaUrl: mediaUrl.slice(0, 65000),
      audioDurationSec: Math.max(0, Math.min(120, Math.round(audioDurationSec))),
      readBy: [senderUid],
      createdAt: now,
    });

    batch.update(doc(db, 'matches', match.id), {
      lastMessageText: previewText,
      lastMessageSenderId: senderUid,
      ...unreadPatch,
      typingUid: '',
      updatedAt: now,
    });

    await batch.commit();

    const notifRef = doc(collection(db, 'notifications'));
    await setDoc(notifRef, {
      recipientUid,
      actorUid: senderUid,
      type: 'message',
      title: `Message from ${senderName}`,
      body: previewText.slice(0, 180) || 'Sent you a message',
      relatedId: match.id,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `matches/${match.id}/messages`);
  }
}

export async function markMatchRead(
  match: MutualMatch,
  viewerUid: string,
  unreadMessages: ChatMessage[],
  allowReadReceipts: boolean
): Promise<void> {
  try {
    const isA = match.userA === viewerUid;
    const myUnread = isA ? match.unreadByA : match.unreadByB;
    const batch = writeBatch(db);
    let hasWrites = false;

    if (myUnread > 0) {
      batch.update(doc(db, 'matches', match.id), {
        ...(isA ? { unreadByA: 0 } : { unreadByB: 0 }),
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (allowReadReceipts) {
      for (const msg of unreadMessages) {
        if (msg.senderId !== viewerUid && !msg.readBy.includes(viewerUid)) {
          batch.update(doc(db, 'matches', match.id, 'messages', msg.id), {
            readBy: arrayUnion(viewerUid),
          });
          hasWrites = true;
        }
      }
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${match.id}`);
  }
}

export async function setTypingStatus(matchId: string, typingUid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      typingUid,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking indicator
  }
}

export async function unmatchConnection(matchId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      status: 'unmatched',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function blockUser(
  blockerUid: string,
  targetUid: string,
  reason = 'Blocked by user'
): Promise<void> {
  const blockPath = `users/${blockerUid}/blocks/${targetUid}`;
  try {
    await setDoc(doc(db, 'users', blockerUid, 'blocks', targetUid), {
      blockerUid,
      blockedUid: targetUid,
      reason: reason.slice(0, 200),
      createdAt: serverTimestamp(),
    });

    if (!targetUid.startsWith('demo_')) {
      const { matchId } = buildMatchId(blockerUid, targetUid);
      const matchSnap = await getDoc(doc(db, 'matches', matchId));
      if (matchSnap.exists() && (matchSnap.data() as MutualMatch).status === 'active') {
        await updateDoc(doc(db, 'matches', matchId), {
          status: 'unmatched',
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, blockPath);
  }
}

export async function unblockUser(blockerUid: string, targetUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', blockerUid, 'blocks', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${blockerUid}/blocks/${targetUid}`);
  }
}

export async function fetchBlockedUsers(uid: string): Promise<UserBlock[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'blocks'), limit(100)));
    return snap.docs.map((d) => d.data() as UserBlock);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/blocks`);
  }
}

export async function submitSafetyReport(
  reporterUid: string,
  reportedUid: string,
  category: ReportCategory,
  details: string,
  reportedMessageExcerpt = ''
): Promise<void> {
  const reportRef = doc(collection(db, 'reports'));
  try {
    await setDoc(reportRef, {
      reporterUid,
      reportedUid,
      category,
      details: details.trim().slice(0, VALIDATION_LIMITS.REPORT_DETAILS_MAX),
      reportedMessageExcerpt: reportedMessageExcerpt.trim().slice(0, 240),
      status: 'submitted',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reports');
  }
}

export async function sendUserSupportMessage(
  profile: PublicUserProfile,
  text: string
): Promise<void> {
  const threadRef = doc(db, 'supportThreads', profile.uid);
  const msgRef = doc(collection(db, 'supportThreads', profile.uid, 'messages'));
  const now = serverTimestamp();
  const cleanText = text.trim().slice(0, VALIDATION_LIMITS.MESSAGE_MAX);

  try {
    const existingSnap = await getDoc(threadRef);
    if (!existingSnap.exists()) {
      await setDoc(threadRef, {
        uid: profile.uid,
        userName: profile.displayName.slice(0, 60),
        userUsername: profile.username.slice(0, 40),
        userAvatar: profile.avatarUrl.slice(0, 2048),
        status: 'open',
        lastMessageText: cleanText.slice(0, 240),
        lastSenderRole: 'user',
        unreadByAdmin: 1,
        unreadByUser: 0,
        createdAt: now,
        updatedAt: now,
      });
      await setDoc(msgRef, {
        threadUid: profile.uid,
        senderUid: profile.uid,
        senderRole: 'user',
        senderName: profile.displayName.slice(0, 60),
        text: cleanText,
        createdAt: serverTimestamp(),
      });
      return;
    }

    const batch = writeBatch(db);
    batch.update(threadRef, {
      status: 'open',
      lastMessageText: cleanText.slice(0, 240),
      lastSenderRole: 'user',
      unreadByAdmin: increment(1),
      unreadByUser: 0,
      updatedAt: now,
    });

    batch.set(msgRef, {
      threadUid: profile.uid,
      senderUid: profile.uid,
      senderRole: 'user',
      senderName: profile.displayName.slice(0, 60),
      text: cleanText,
      createdAt: now,
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `supportThreads/${profile.uid}`);
  }
}

export async function markSupportReadByUser(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'supportThreads', uid), {
      unreadByUser: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Thread may not exist yet
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notifId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notifId}`);
  }
}

export async function markAllNotificationsRead(notifs: UserNotification[]): Promise<void> {
  const unread = notifs.filter((n) => !n.read);
  if (unread.length === 0) return;
  try {
    const batch = writeBatch(db);
    unread.slice(0, 50).forEach((n) => {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function deleteEntireAccount(
  firebaseUser: User,
  profile: PublicUserProfile | null
): Promise<void> {
  const uid = firebaseUser.uid;
  try {
    const matchesSnap = await getDocs(
      query(collection(db, 'matches'), where('participants', 'array-contains', uid), limit(100))
    );
    const batch = writeBatch(db);

    matchesSnap.docs.forEach((m) => {
      if ((m.data() as MutualMatch).status === 'active') {
        batch.update(m.ref, { status: 'unmatched', updatedAt: serverTimestamp() });
      }
    });

    const sentLikes = await getDocs(
      query(collection(db, 'likes'), where('fromUid', '==', uid), limit(200))
    );
    sentLikes.docs.forEach((l) => batch.delete(l.ref));

    const blocks = await getDocs(query(collection(db, 'users', uid, 'blocks'), limit(100)));
    blocks.docs.forEach((b) => batch.delete(b.ref));

    const notifs = await getDocs(
      query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(100))
    );
    notifs.docs.forEach((n) => batch.delete(n.ref));

    if (profile?.username) {
      batch.delete(doc(db, 'usernames', profile.username));
    }
    batch.delete(doc(db, 'userPrivate', uid));
    batch.delete(doc(db, 'users', uid));

    await batch.commit();
    await deleteUser(firebaseUser);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}
