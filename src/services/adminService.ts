import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateSaltHex, hashAdminPassword, verifyAdminPassword } from '../lib/adminCrypto';
import {
  AdminConfigStatus,
  ChatMessage,
  MutualMatch,
  PublicUserProfile,
  SafetyReport,
  SupportMessage,
  SupportThread,
} from '../types/vybemate';

export const ADMIN_EMAIL = 'aryansingh47991@gmail.com';
export const LEGACY_ADMIN_EMAIL = 'admin@vybemate.app';

function toMs(ts: unknown): number {
  if (!ts) return Date.now();
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return ((ts as { seconds: number }).seconds || 0) * 1000;
  }
  return Date.now();
}

export async function getAdminSetupStatus(): Promise<AdminConfigStatus | null> {
  try {
    const snap = await getDoc(doc(db, 'adminConfig', 'status'));
    return snap.exists() ? (snap.data() as AdminConfigStatus) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'adminConfig/status');
  }
}

export async function completeFirstTimeAdminSetup(
  user: User,
  chosenPassword: string
): Promise<void> {
  const salt = generateSaltHex();
  const hash = await hashAdminPassword(chosenPassword, salt);
  const now = serverTimestamp();

  const batch = writeBatch(db);
  batch.set(doc(db, 'admins', user.uid), {
    uid: user.uid,
    email: user.email || ADMIN_EMAIL,
    role: 'super_admin',
    displayName: 'VYBEMATE Admin',
    createdAt: now,
  });
  batch.set(doc(db, 'adminConfig', 'credentials'), {
    adminEmail: ADMIN_EMAIL,
    passcodeHash: hash,
    passcodeSalt: salt,
    createdByUid: user.uid,
    createdAt: now,
    updatedAt: now,
  });
  batch.set(doc(db, 'adminConfig', 'status'), {
    setupComplete: true,
    adminEmail: ADMIN_EMAIL,
    updatedAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'adminConfig');
  }
}

export async function verifyAdminPasscode(
  user: User,
  enteredPassword: string
): Promise<boolean> {
  try {
    const credSnap = await getDoc(doc(db, 'adminConfig', 'credentials'));
    if (!credSnap.exists()) return false;
    const data = credSnap.data() as {
      passcodeHash: string;
      passcodeSalt: string;
    };
    const ok = await verifyAdminPassword(enteredPassword, data.passcodeSalt, data.passcodeHash);
    if (!ok) return false;

    const adminRef = doc(db, 'admins', user.uid);
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists()) {
      await setDoc(adminRef, {
        uid: user.uid,
        email: user.email || ADMIN_EMAIL,
        role: 'super_admin',
        displayName: 'VYBEMATE Admin',
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'adminConfig/credentials');
  }
}

export async function fetchAllRegisteredUsers(): Promise<PublicUserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => {
      const data = d.data() as PublicUserProfile;
      return {
        ...data,
        localLastActiveMs: toMs(data.lastActiveAt || data.updatedAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function suspendOrRestoreUser(
  adminUid: string,
  targetUid: string,
  nextStatus: 'active' | 'suspended',
  reason: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      accountStatus: nextStatus,
      suspensionReason: nextStatus === 'suspended' ? reason.slice(0, 200) : '',
      discoverable: nextStatus === 'active',
      updatedAt: serverTimestamp(),
    });

    const notifRef = doc(collection(db, 'notifications'));
    await setDoc(notifRef, {
      recipientUid: targetUid,
      actorUid: adminUid,
      type: 'safety',
      title: nextStatus === 'suspended' ? 'Account Suspended' : 'Account Restored',
      body:
        nextStatus === 'suspended'
          ? `Your account was suspended by VYBEMATE Trust & Safety: ${reason.slice(0, 120)}`
          : 'Your VYBEMATE account has been restored and is active again.',
      relatedId: targetUid,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function fetchAllMatchesForModeration(
  usersList: PublicUserProfile[]
): Promise<MutualMatch[]> {
  try {
    const snap = await getDocs(query(collection(db, 'matches'), limit(80)));
    return snap.docs.map((d) => {
      const m = { id: d.id, ...(d.data() as Omit<MutualMatch, 'id'>) };
      return {
        ...m,
        userAProfile: usersList.find((u) => u.uid === m.userA),
        userBProfile: usersList.find((u) => u.uid === m.userB),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'matches');
  }
}

export async function fetchMatchMessagesForModeration(matchId: string): Promise<ChatMessage[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'matches', matchId, 'messages'), orderBy('createdAt', 'asc'), limit(100))
    );
    return snap.docs.map((d) => {
      const data = d.data() as Omit<ChatMessage, 'id'>;
      return {
        id: d.id,
        ...data,
        localTimestampMs: toMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `matches/${matchId}/messages`);
  }
}

export async function fetchAllReports(): Promise<SafetyReport[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reports'), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Omit<SafetyReport, 'id'>;
        return {
          id: d.id,
          ...data,
          localTimestampMs: toMs(data.createdAt),
        };
      })
      .sort((a, b) => (b.localTimestampMs || 0) - (a.localTimestampMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function updateReportStatus(
  reportId: string,
  status: 'reviewed' | 'action_taken'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', reportId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function fetchAllSupportThreads(): Promise<SupportThread[]> {
  try {
    const snap = await getDocs(query(collection(db, 'supportThreads'), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data() as SupportThread;
        return {
          ...data,
          localUpdatedMs: toMs(data.updatedAt),
        };
      })
      .sort((a, b) => (b.localUpdatedMs || 0) - (a.localUpdatedMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportThreads');
  }
}

export async function fetchSupportMessages(userUid: string): Promise<SupportMessage[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'supportThreads', userUid, 'messages'), orderBy('createdAt', 'asc'), limit(100))
    );
    return snap.docs.map((d) => {
      const data = d.data() as Omit<SupportMessage, 'id'>;
      return {
        id: d.id,
        ...data,
        localTimestampMs: toMs(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `supportThreads/${userUid}/messages`);
  }
}

export async function sendAdminSupportReply(
  adminUid: string,
  userUid: string,
  text: string,
  resolveThread = false
): Promise<void> {
  const cleanText = text.trim().slice(0, 1000);
  const now = serverTimestamp();
  const threadRef = doc(db, 'supportThreads', userUid);
  const msgRef = doc(collection(db, 'supportThreads', userUid, 'messages'));

  try {
    const batch = writeBatch(db);
    batch.set(msgRef, {
      threadUid: userUid,
      senderUid: adminUid,
      senderRole: 'support',
      senderName: 'VYBEMATE Support',
      text: cleanText,
      createdAt: now,
    });
    batch.update(threadRef, {
      status: resolveThread ? 'resolved' : 'open',
      lastMessageText: cleanText.slice(0, 240),
      lastSenderRole: 'support',
      unreadByAdmin: 0,
      unreadByUser: increment(1),
      updatedAt: now,
    });
    await batch.commit();

    // Send official Support notification
    const notifRef = doc(collection(db, 'notifications'));
    await setDoc(notifRef, {
      recipientUid: userUid,
      actorUid: adminUid,
      type: 'support',
      title: 'Reply from VYBEMATE Support',
      body: cleanText.slice(0, 180),
      relatedId: userUid,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `supportThreads/${userUid}`);
  }
}

export async function markSupportReadByAdmin(userUid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'supportThreads', userUid), {
      unreadByAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking
  }
}

export async function sendSupportNotificationToUser(
  adminUid: string,
  targetUid: string,
  title: string,
  body: string
): Promise<void> {
  try {
    await setDoc(doc(collection(db, 'notifications')), {
      recipientUid: targetUid,
      actorUid: adminUid,
      type: 'support',
      title: title.trim().slice(0, 80),
      body: body.trim().slice(0, 200),
      relatedId: targetUid,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications');
  }
}
