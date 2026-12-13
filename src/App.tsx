import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  Bell,
  Compass,
  Headphones,
  Heart,
  Loader2,
  LogIn,
  MessageCircle,
  Settings,
  Shield,
  ShieldAlert,
  User as UserIcon,
} from 'lucide-react';
import { AdminDashboard } from './components/AdminDashboard';
import { AgeGateScreen } from './components/AgeGateScreen';
import { AuthScreen } from './components/AuthScreen';
import { AvatarImg } from './components/AvatarImg';
import { DiscoverView } from './components/DiscoverView';
import { EditProfileView } from './components/EditProfileView';
import { LikesView } from './components/LikesView';
import { MatchesChatView } from './components/MatchesChatView';
import { NotificationsView } from './components/NotificationsView';
import { OfflineStatusBanner, PWAInstallBanner } from './components/PWAComponents';
import { ProfileSetupScreen } from './components/ProfileSetupScreen';
import { ProfileView } from './components/ProfileView';
import {
  BlockConfirmModal,
  MatchCelebrationModal,
  ReportModal,
} from './components/SafetyModals';
import { SettingsView } from './components/SettingsView';
import { SupportView } from './components/SupportView';
import { WelcomeScreen } from './components/WelcomeScreen';
import {
  CURATED_PORTRAITS,
  DEMO_PROFILES,
  DEMO_REPLIES,
} from './data/demoProfiles';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  requestPushNotifications,
  subscribeForegroundPush,
  triggerBrowserNotification,
} from './lib/notifications';
import { checkRateLimit } from './lib/safety';
import { ADMIN_EMAIL } from './services/adminService';
import {
  blockUser,
  deleteEntireAccount,
  fetchBlockedUsers,
  fetchDiscoverProfiles,
  getPrivateAccount,
  getUserProfile,
  markAllNotificationsRead,
  markMatchRead,
  markNotificationRead,
  markSupportReadByUser,
  recordDiscoveryAction,
  sendChatMessage,
  sendUserSupportMessage,
  setTypingStatus,
  submitSafetyReport,
  unblockUser,
  unmatchConnection,
  updatePrivacySettings,
  updatePushSettings,
  updateUserPresence,
  updateUserProfile,
} from './services/vybemateService';
import {
  AppScreen,
  ChatMessage,
  DiscoveryLike,
  MutualMatch,
  PrivateUserAccount,
  PublicUserProfile,
  ReportCategory,
  SupportMessage,
  SupportThread,
  UserBlock,
  UserNotification,
} from './types/vybemate';
import { doc } from 'firebase/firestore';

const PREVIEW_USER_PUBLIC: PublicUserProfile = {
  uid: 'preview_user',
  displayName: 'Alex Morgan',
  username: 'alexvibes',
  age: 27,
  isAdultVerified: true,
  isAiProfile: false,
  city: 'San Francisco',
  showLocation: true,
  discoverable: true,
  isOnline: true,
  accountStatus: 'active',
  suspensionReason: '',
  bio: 'Design researcher who loves specialty pour-overs, Sunday vinyl markets, and coastal architectural walks.',
  vibePrompt: 'Ask me about my favorite neighborhood espresso spot.',
  avatarUrl: CURATED_PORTRAITS[0],
  photos: [CURATED_PORTRAITS[0], CURATED_PORTRAITS[1]],
  interests: ['Specialty Coffee', 'Design', 'Contemporary Art', 'Vinyl Collecting', 'Architecture'],
};

const PREVIEW_USER_PRIVATE: PrivateUserAccount = {
  uid: 'preview_user',
  email: 'preview@vybemate.app',
  birthYear: 1999,
  isAdultVerified: true,
  showLocation: true,
  showOnlineStatus: true,
  discoverable: true,
  readReceipts: true,
  pushEnabled: false,
  fcmToken: '',
  minAgePreference: 18,
  maxAgePreference: 55,
};

function toMillis(ts: unknown): number {
  if (!ts) return Date.now();
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return ((ts as { seconds: number }).seconds || 0) * 1000;
  }
  return Date.now();
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const [screen, setScreen] = useState<AppScreen>('welcome');
  const [verifiedAge, setVerifiedAge] = useState<{ age: number; birthYear: number } | null>(null);

  const [myProfile, setMyProfile] = useState<PublicUserProfile | null>(null);
  const [myPrivate, setMyPrivate] = useState<PrivateUserAccount | null>(null);

  // Firestore community data
  const [firestoreProfiles, setFirestoreProfiles] = useState<PublicUserProfile[]>([]);
  const [loadingDiscover, setLoadingDiscover] = useState(false);
  const [sentLikes, setSentLikes] = useState<DiscoveryLike[]>([]);
  const [incomingLikes, setIncomingLikes] = useState<DiscoveryLike[]>([]);
  const [firestoreMatches, setFirestoreMatches] = useState<MutualMatch[]>([]);
  const [firestoreMessages, setFirestoreMessages] = useState<ChatMessage[]>([]);
  const [firestoreNotifs, setFirestoreNotifs] = useState<UserNotification[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<UserBlock[]>([]);
  const [supportThread, setSupportThread] = useState<SupportThread | null>(null);
  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([]);

  // Local / Demo interactive state (for Preview Mode & solo demo interactions)
  const [demoActions, setDemoActions] = useState<Record<string, 'like' | 'pass'>>({});
  const [demoMatches, setDemoMatches] = useState<MutualMatch[]>([]);
  const [demoMessagesByMatch, setDemoMessagesByMatch] = useState<Record<string, ChatMessage[]>>({});
  const [demoTypingMatchId, setDemoTypingMatchId] = useState<string | null>(null);
  const [demoNotifs, setDemoNotifs] = useState<UserNotification[]>([]);
  const [demoSupportMessages, setDemoSupportMessages] = useState<SupportMessage[]>([]);

  // Active Chat & Modals
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [celebratingMatch, setCelebratingMatch] = useState<{
    profile: PublicUserProfile;
    matchId: string;
  } | null>(null);
  const [blockTarget, setBlockTarget] = useState<PublicUserProfile | null>(null);
  const [reportContext, setReportContext] = useState<{
    target: PublicUserProfile;
    excerpt?: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const isOnline = useOnlineStatus();
  const [pendingQueue, setPendingQueue] = useState<
    (ChatMessage & { matchSnapshot: MutualMatch })[]
  >([]);
  const [justSyncedCount, setJustSyncedCount] = useState(0);
  const [pendingRoute, setPendingRoute] = useState<{
    matchId?: string;
    screen?: AppScreen;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const matchId = params.get('matchId') || undefined;
    const screenParam = params.get('screen') as AppScreen | null;
    if (matchId) return { matchId, screen: 'chat' };
    if (screenParam && ['discover', 'likes', 'matches', 'notifications', 'support', 'settings', 'profile'].includes(screenParam)) {
      return { screen: screenParam };
    }
    return null;
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const isPreviewModeRef = useRef(isPreviewMode);
  isPreviewModeRef.current = isPreviewMode;

  const firestoreProfilesRef = useRef(firestoreProfiles);
  firestoreProfilesRef.current = firestoreProfiles;

  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifInitializedRef = useRef(false);
  const syncingQueueRef = useRef(false);

  // 1. Auth Readiness Gate
  useEffect(() => {
    const loadUserDocs = async (uid: string) => {
      try {
        return await Promise.all([getUserProfile(uid), getPrivateAccount(uid)]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('offline') || msg.includes('unavailable')) {
          await new Promise((r) => setTimeout(r, 900));
          return await Promise.all([getUserProfile(uid), getPrivateAccount(uid)]);
        }
        throw err;
      }
    };

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user && user.emailVerified) {
        setIsPreviewMode(false);
        try {
          const [pub, priv] = await loadUserDocs(user.uid);
          if (pub && priv) {
            setMyProfile(pub);
            setMyPrivate(priv);
            setScreen((prev) =>
              prev === 'welcome' || prev === 'auth' || prev === 'age-gate' || prev === 'create-profile'
                ? 'discover'
                : prev
            );
          } else {
            setMyProfile(null);
            setMyPrivate(null);
            setScreen('age-gate');
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('offline') || msg.includes('unavailable')) {
            showToast('Reconnecting to Firestore...');
          } else {
            setScreen('age-gate');
          }
        }
      } else if (!isPreviewModeRef.current) {
        setMyProfile(null);
        setMyPrivate(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [showToast]);

  const currentUid = isPreviewMode ? PREVIEW_USER_PUBLIC.uid : firebaseUser?.uid || '';
  const activeProfile = isPreviewMode ? myProfile || PREVIEW_USER_PUBLIC : myProfile;
  const activePrivate = isPreviewMode ? myPrivate || PREVIEW_USER_PRIVATE : myPrivate;

  // 1b. Listen to Notification Click Deep-Links (SW postMessage + in-page click)
  useEffect(() => {
    const applyRoute = (detail?: { matchId?: string; screen?: string }) => {
      if (!detail) return;
      if (detail.matchId) {
        setPendingRoute({ matchId: detail.matchId, screen: 'chat' });
      } else if (detail.screen) {
        setPendingRoute({ screen: detail.screen as AppScreen });
      }
    };

    const onCustomRoute = (e: Event) => {
      applyRoute((e as CustomEvent<{ matchId?: string; screen?: string }>).detail);
    };

    const onSwMessage = (e: MessageEvent) => {
      if (e.data?.type === 'VYBEMATE_OPEN_ROUTE') {
        applyRoute({ matchId: e.data.matchId, screen: e.data.screen });
      }
    };

    window.addEventListener('vybemate:open-route', onCustomRoute);
    navigator.serviceWorker?.addEventListener('message', onSwMessage);
    return () => {
      window.removeEventListener('vybemate:open-route', onCustomRoute);
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
    };
  }, []);

  useEffect(() => {
    if (!pendingRoute || !activeProfile) return;
    if (pendingRoute.matchId) {
      setSelectedMatchId(pendingRoute.matchId);
      setScreen('chat');
    } else if (pendingRoute.screen) {
      setScreen(pendingRoute.screen);
    }
    setPendingRoute(null);
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [pendingRoute, activeProfile]);

  // 1c. Persist & Sync Offline Queued Chat Messages when Back Online
  useEffect(() => {
    if (!currentUid || isPreviewMode) {
      setPendingQueue([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`vybemate_pending_msgs_v1_${currentUid}`);
      if (raw) {
        const parsed = JSON.parse(raw) as (ChatMessage & { matchSnapshot: MutualMatch })[];
        if (Array.isArray(parsed)) setPendingQueue(parsed);
      } else {
        setPendingQueue([]);
      }
    } catch {
      setPendingQueue([]);
    }
  }, [currentUid, isPreviewMode]);

  useEffect(() => {
    if (!currentUid || isPreviewMode) return;
    try {
      if (pendingQueue.length === 0) {
        localStorage.removeItem(`vybemate_pending_msgs_v1_${currentUid}`);
      } else {
        localStorage.setItem(`vybemate_pending_msgs_v1_${currentUid}`, JSON.stringify(pendingQueue));
      }
    } catch {
      // Ignore storage quota issues
    }
  }, [pendingQueue, currentUid, isPreviewMode]);

  useEffect(() => {
    if (!isOnline || isPreviewMode || !activeProfile || pendingQueue.length === 0 || syncingQueueRef.current) {
      return;
    }
    syncingQueueRef.current = true;
    const queueSnapshot = [...pendingQueue];

    void (async () => {
      let synced = 0;
      const remaining: (ChatMessage & { matchSnapshot: MutualMatch })[] = [];

      for (const item of queueSnapshot) {
        try {
          await sendChatMessage({
            match: item.matchSnapshot,
            senderUid: activeProfile.uid,
            senderName: activeProfile.displayName,
            type: item.type,
            text: item.text,
            mediaUrl: item.mediaUrl || undefined,
            audioDurationSec: item.audioDurationSec || undefined,
          });
          synced += 1;
        } catch {
          remaining.push({ ...item, deliveryStatus: 'failed' });
        }
      }

      setPendingQueue((prev) => {
        const processedIds = new Set(queueSnapshot.map((q) => q.id));
        const newlyAdded = prev.filter((p) => !processedIds.has(p.id));
        return [...remaining, ...newlyAdded];
      });

      if (synced > 0) {
        setJustSyncedCount(synced);
        showToast(`Back online — delivered ${synced} queued message${synced > 1 ? 's' : ''}.`);
        setTimeout(() => setJustSyncedCount(0), 4000);
      }
      syncingQueueRef.current = false;
    })();
  }, [isOnline, isPreviewMode, activeProfile, pendingQueue, showToast]);

  // 2. Load Discoverable Profiles & Blocks when Authenticated
  useEffect(() => {
    if (!authReady || isPreviewMode || !firebaseUser?.emailVerified || !myProfile) return;
    let cancelled = false;
    setLoadingDiscover(true);
    Promise.all([
      fetchDiscoverProfiles(firebaseUser.uid),
      fetchBlockedUsers(firebaseUser.uid),
    ])
      .then(([profiles, blocks]) => {
        if (cancelled) return;
        setFirestoreProfiles(profiles);
        setBlockedUsers(blocks);
      })
      .finally(() => {
        if (!cancelled) setLoadingDiscover(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, isPreviewMode, firebaseUser, myProfile]);

  // 2b. Online Presence Heartbeat
  useEffect(() => {
    if (!authReady || isPreviewMode || !firebaseUser?.emailVerified || !myProfile) return;
    const uid = firebaseUser.uid;
    const showPresence = myPrivate?.showOnlineStatus ?? true;

    void updateUserPresence(uid, showPresence);

    const onVisibility = () => {
      void updateUserPresence(uid, !document.hidden && showPresence);
    };
    const onUnload = () => {
      void updateUserPresence(uid, false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onUnload);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onUnload);
      void updateUserPresence(uid, false);
    };
  }, [authReady, isPreviewMode, firebaseUser?.uid, firebaseUser?.emailVerified, Boolean(myProfile), myPrivate?.showOnlineStatus]);

  // 3. Real-time Likes Listeners (Sent + Incoming)
  useEffect(() => {
    if (!authReady || isPreviewMode || !firebaseUser?.emailVerified || !myProfile) return;
    const uid = firebaseUser.uid;

    const sentQ = query(collection(db, 'likes'), where('fromUid', '==', uid), limit(150));
    const unsubSent = onSnapshot(
      sentQ,
      (snap) => {
        setSentLikes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiscoveryLike, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'likes')
    );

    const incomingQ = query(
      collection(db, 'likes'),
      where('toUid', '==', uid),
      where('action', '==', 'like'),
      limit(100)
    );
    const unsubIncoming = onSnapshot(
      incomingQ,
      (snap) => {
        setIncomingLikes(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DiscoveryLike, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'likes')
    );

    return () => {
      unsubSent();
      unsubIncoming();
    };
  }, [authReady, isPreviewMode, firebaseUser, myProfile]);

  // 4. Real-time Matches Listener (Hydrates Partner Profiles)
  useEffect(() => {
    if (!authReady || isPreviewMode || !firebaseUser?.emailVerified || !myProfile) return;
    const uid = firebaseUser.uid;

    const matchesQ = query(
      collection(db, 'matches'),
      where('participants', 'array-contains', uid),
      limit(50)
    );
    const unsub = onSnapshot(
      matchesQ,
      async (snap) => {
        const rawMatches = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MutualMatch, 'id'>),
        }));
        const hydrated = await Promise.all(
          rawMatches.map(async (m) => {
            const partnerUid = m.userA === uid ? m.userB : m.userA;
            const partner =
              firestoreProfilesRef.current.find((p) => p.uid === partnerUid) ||
              (await getUserProfile(partnerUid).catch(() => null));
            return { ...m, partnerProfile: partner || undefined };
          })
        );
        setFirestoreMatches(hydrated);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'matches')
    );
    return unsub;
  }, [authReady, isPreviewMode, firebaseUser?.uid, firebaseUser?.emailVerified, Boolean(myProfile)]);

  // 5. Real-time Messages Listener for Selected Firestore Match
  useEffect(() => {
    if (
      !authReady ||
      isPreviewMode ||
      !firebaseUser?.emailVerified ||
      !selectedMatchId ||
      selectedMatchId.startsWith('demo_match_')
    ) {
      setFirestoreMessages((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const msgPath = `matches/${selectedMatchId}/messages`;
    const msgQ = query(collection(db, msgPath), orderBy('createdAt', 'asc'), limit(100));
    const unsub = onSnapshot(
      msgQ,
      (snap) => {
        const list: ChatMessage[] = snap.docs.map((d) => {
          const data = d.data() as Omit<ChatMessage, 'id'>;
          return {
            id: d.id,
            ...data,
            localTimestampMs: toMillis(data.createdAt),
          };
        });
        setFirestoreMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath)
    );
    return unsub;
  }, [authReady, isPreviewMode, firebaseUser, selectedMatchId]);

  // 6. Real-time Notifications Listener + Push Alert Trigger
  useEffect(() => {
    if (!authReady || isPreviewMode || !firebaseUser?.emailVerified || !myProfile) {
      notifInitializedRef.current = false;
      seenNotifIdsRef.current.clear();
      return;
    }
    const uid = firebaseUser.uid;
    const notifQ = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', uid),
      limit(50)
    );
    const unsub = onSnapshot(
      notifQ,
      (snap) => {
        const list = snap.docs
          .map((d) => {
            const data = d.data() as Omit<UserNotification, 'id'>;
            return {
              id: d.id,
              ...data,
              localTimestampMs: toMillis(data.createdAt),
            };
          })
          .sort((a, b) => (b.localTimestampMs || 0) - (a.localTimestampMs || 0));

        if (!notifInitializedRef.current) {
          list.forEach((n) => seenNotifIdsRef.current.add(n.id));
          notifInitializedRef.current = true;
        } else if (myPrivate?.pushEnabled) {
          list.forEach((n) => {
            if (!seenNotifIdsRef.current.has(n.id) && !n.read) {
              triggerBrowserNotification(n.title, n.body, {
                matchId: n.type === 'match' || n.type === 'message' ? n.relatedId : undefined,
                screen:
                  n.type === 'support'
                    ? 'support'
                    : n.type === 'like'
                      ? 'likes'
                      : n.type === 'safety'
                        ? 'notifications'
                        : undefined,
              });
            }
            seenNotifIdsRef.current.add(n.id);
          });
        }

        setFirestoreNotifs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );
    return unsub;
  }, [authReady, isPreviewMode, firebaseUser, myProfile, myPrivate?.pushEnabled]);

  // 6b. Foreground FCM Push Listener
  useEffect(() => {
    if (!authReady || isPreviewMode || !firebaseUser?.emailVerified || !myPrivate?.pushEnabled) return;
    return subscribeForegroundPush(({ title, body, matchId, screen: targetScreen }) => {
      triggerBrowserNotification(title, body, { matchId, screen: targetScreen });
      showToast(title);
    });
  }, [authReady, isPreviewMode, firebaseUser?.emailVerified, myPrivate?.pushEnabled, showToast]);

  // 7. Real-time Support Thread Listener (User Inbox)
  useEffect(() => {
    if (!authReady || isPreviewMode || !firebaseUser?.emailVerified || !myProfile) {
      setSupportThread(null);
      return;
    }
    const uid = firebaseUser.uid;
    const unsub = onSnapshot(
      doc(db, 'supportThreads', uid),
      (snap) => {
        if (!snap.exists()) {
          setSupportThread(null);
          return;
        }
        const data = snap.data() as SupportThread;
        setSupportThread({ ...data, localUpdatedMs: toMillis(data.updatedAt) });
      },
      () => {
        setSupportThread(null);
      }
    );
    return unsub;
  }, [authReady, isPreviewMode, firebaseUser?.uid, firebaseUser?.emailVerified, Boolean(myProfile)]);

  // 8. Real-time Support Messages Listener (Only subscribes once thread exists)
  useEffect(() => {
    if (!authReady || isPreviewMode || !firebaseUser?.emailVerified || !supportThread) {
      setSupportMessages((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const uid = firebaseUser.uid;
    const msgQ = query(
      collection(db, 'supportThreads', uid, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(
      msgQ,
      (snap) => {
        const list: SupportMessage[] = snap.docs.map((d) => {
          const data = d.data() as Omit<SupportMessage, 'id'>;
          return {
            id: d.id,
            ...data,
            localTimestampMs: toMillis(data.createdAt),
          };
        });
        setSupportMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `supportThreads/${uid}/messages`)
    );
    return unsub;
  }, [authReady, isPreviewMode, firebaseUser?.uid, firebaseUser?.emailVerified, Boolean(supportThread)]);

  // Clear unread support count when opening Support screen
  useEffect(() => {
    if (screen === 'support' && !isPreviewMode && firebaseUser?.uid && (supportThread?.unreadByUser || 0) > 0) {
      void markSupportReadByUser(firebaseUser.uid);
    }
  }, [screen, isPreviewMode, firebaseUser?.uid, supportThread?.unreadByUser]);

  // Mark active match messages read automatically
  const allMatches = useMemo(() => {
    const blockedSet = new Set(blockedUsers.map((b) => b.blockedUid));
    return [...firestoreMatches, ...demoMatches].filter((m) => {
      const partnerUid = m.partnerProfile?.uid || (m.userA === currentUid ? m.userB : m.userA);
      return m.status === 'active' && !blockedSet.has(partnerUid);
    });
  }, [firestoreMatches, demoMatches, blockedUsers, currentUid]);

  const selectedMatch = useMemo(
    () => allMatches.find((m) => m.id === selectedMatchId) || null,
    [allMatches, selectedMatchId]
  );

  useEffect(() => {
    if (!selectedMatch || !currentUid) return;
    if (selectedMatch.id.startsWith('demo_match_')) {
      if (selectedMatch.unreadByA > 0 || selectedMatch.unreadByB > 0) {
        setDemoMatches((prev) =>
          prev.map((m) =>
            m.id === selectedMatch.id && (m.unreadByA > 0 || m.unreadByB > 0)
              ? { ...m, unreadByA: 0, unreadByB: 0 }
              : m
          )
        );
      }
      return;
    }
    const unreadMsgs = firestoreMessages.filter(
      (msg) => msg.senderId !== currentUid && !msg.readBy.includes(currentUid)
    );
    const myUnread = selectedMatch.userA === currentUid ? selectedMatch.unreadByA : selectedMatch.unreadByB;
    if (myUnread > 0 || unreadMsgs.length > 0) {
      void markMatchRead(
        selectedMatch,
        currentUid,
        unreadMsgs,
        activePrivate?.readReceipts ?? true
      );
    }
  }, [
    selectedMatchId,
    selectedMatch?.unreadByA,
    selectedMatch?.unreadByB,
    firestoreMessages,
    currentUid,
    activePrivate?.readReceipts,
  ]);

  // Computed Discovery Deck (Real eligible Firestore adults + Admin-managed AI profiles + synthetic demo profiles)
  const discoverQueue = useMemo(() => {
    const blockedSet = new Set(blockedUsers.map((b) => b.blockedUid));
    const interactedFirestore = new Set(sentLikes.map((l) => l.toUid));
    const minAge = activePrivate?.minAgePreference ?? 18;
    const maxAge = activePrivate?.maxAgePreference ?? 100;

    const realFiltered = firestoreProfiles.filter(
      (p) =>
        p.uid !== currentUid &&
        p.isAdultVerified &&
        p.discoverable &&
        p.accountStatus !== 'suspended' &&
        !blockedSet.has(p.uid) &&
        !interactedFirestore.has(p.uid) &&
        p.age >= minAge &&
        p.age <= maxAge
    );

    const demoFiltered = DEMO_PROFILES.filter(
      (p) =>
        !blockedSet.has(p.uid) &&
        !demoActions[p.uid] &&
        p.age >= minAge &&
        p.age <= maxAge
    );

    return [...realFiltered, ...demoFiltered];
  }, [firestoreProfiles, blockedUsers, sentLikes, demoActions, currentUid, activePrivate]);

  // Computed Likes Lists
  const { incomingLikeProfiles, sentLikeProfiles } = useMemo(() => {
    const blockedSet = new Set(blockedUsers.map((b) => b.blockedUid));
    const matchedPartnerUids = new Set(
      allMatches.map((m) => (m.userA === currentUid ? m.userB : m.userA))
    );
    const mySentSet = new Set(sentLikes.map((l) => l.toUid));

    const realIncoming: PublicUserProfile[] = [];
    incomingLikes.forEach((l) => {
      if (blockedSet.has(l.fromUid) || matchedPartnerUids.has(l.fromUid) || mySentSet.has(l.fromUid)) {
        return;
      }
      const prof = firestoreProfiles.find((p) => p.uid === l.fromUid);
      if (prof && prof.accountStatus !== 'suspended') realIncoming.push(prof);
    });

    const demoIncoming = DEMO_PROFILES.filter(
      (p) =>
        p.likedCurrentUser &&
        !blockedSet.has(p.uid) &&
        !demoActions[p.uid] &&
        !matchedPartnerUids.has(p.uid)
    );

    const realSent: PublicUserProfile[] = [];
    sentLikes
      .filter((l) => l.action === 'like' && !matchedPartnerUids.has(l.toUid) && !blockedSet.has(l.toUid))
      .forEach((l) => {
        const prof = firestoreProfiles.find((p) => p.uid === l.toUid);
        if (prof) realSent.push(prof);
      });

    const demoSent = DEMO_PROFILES.filter(
      (p) =>
        demoActions[p.uid] === 'like' &&
        !matchedPartnerUids.has(p.uid) &&
        !blockedSet.has(p.uid)
    );

    return {
      incomingLikeProfiles: [...realIncoming, ...demoIncoming],
      sentLikeProfiles: [...realSent, ...demoSent],
    };
  }, [
    blockedUsers,
    allMatches,
    currentUid,
    sentLikes,
    incomingLikes,
    firestoreProfiles,
    demoActions,
  ]);

  const allNotifications = useMemo(() => {
    return [...firestoreNotifs, ...demoNotifs].sort(
      (a, b) => (b.localTimestampMs || 0) - (a.localTimestampMs || 0)
    );
  }, [firestoreNotifs, demoNotifs]);

  const totalUnreadMessages = useMemo(
    () =>
      allMatches.reduce((acc, m) => {
        const count = m.userA === currentUid ? m.unreadByA : m.unreadByB;
        return acc + (count || 0);
      }, 0),
    [allMatches, currentUid]
  );

  const totalUnreadNotifs = useMemo(
    () => allNotifications.filter((n) => !n.read).length,
    [allNotifications]
  );

  // Handlers
  const handleEnterPreview = () => {
    setIsPreviewMode(true);
    setMyProfile(PREVIEW_USER_PUBLIC);
    setMyPrivate(PREVIEW_USER_PRIVATE);
    setDemoNotifs([
      {
        id: 'demo_notif_welcome',
        recipientUid: PREVIEW_USER_PUBLIC.uid,
        actorUid: 'demo_maya',
        type: 'like',
        title: 'Maya Lin liked your profile',
        body: 'You share 3 interests in common. Like back to unlock private chat!',
        relatedId: 'demo_maya',
        read: false,
        localTimestampMs: Date.now() - 1000 * 60 * 14,
      },
    ]);
    setScreen('discover');
  };

  const handleDiscoveryAction = useCallback(
    async (target: PublicUserProfile, action: 'like' | 'pass') => {
      const rate = checkRateLimit(`swipe_${currentUid}`, 30, 60_000);
      if (!rate.allowed) {
        showToast(`Slow down slightly—try again in ${rate.retryAfterSec}s.`);
        return;
      }

      if (target.isDemo || isPreviewMode) {
        setDemoActions((prev) => ({ ...prev, [target.uid]: action }));

        if (action === 'like' && target.likedCurrentUser) {
          const matchId = `demo_match_${target.uid}`;
          const newMatch: MutualMatch = {
            id: matchId,
            userA: currentUid,
            userB: target.uid,
            participants: [currentUid, target.uid],
            status: 'active',
            lastMessageText: '',
            lastMessageSenderId: '',
            unreadByA: 0,
            unreadByB: 0,
            typingUid: '',
            partnerProfile: target,
          };
          setDemoMatches((prev) =>
            prev.some((m) => m.id === matchId) ? prev : [newMatch, ...prev]
          );
          setDemoNotifs((prev) => [
            {
              id: `notif_match_${Date.now()}`,
              recipientUid: currentUid,
              actorUid: target.uid,
              type: 'match',
              title: `New Match with ${target.displayName}`,
              body: 'You both liked each other. Say hello in Private Chat!',
              relatedId: matchId,
              read: false,
              localTimestampMs: Date.now(),
            },
            ...prev,
          ]);
          setCelebratingMatch({ profile: target, matchId });
        }
        return;
      }

      if (!activeProfile) return;
      const res = await recordDiscoveryAction(
        activeProfile.uid,
        target.uid,
        action,
        activeProfile.displayName
      );
      if (res.matched && res.matchId) {
        setCelebratingMatch({ profile: target, matchId: res.matchId });
      }
    },
    [currentUid, isPreviewMode, activeProfile, showToast]
  );

  const handleSendMessage = async (
    match: MutualMatch,
    payload: {
      type: 'text' | 'image' | 'voice';
      text: string;
      mediaUrl?: string;
      audioDurationSec?: number;
    }
  ) => {
    const rate = checkRateLimit(`chat_${currentUid}`, 15, 15_000);
    if (!rate.allowed) {
      throw new Error(`Sending too quickly. Please wait ${rate.retryAfterSec}s.`);
    }

    if (match.id.startsWith('demo_match_') || isPreviewMode) {
      const msg: ChatMessage = {
        id: `demo_msg_${Date.now()}`,
        matchId: match.id,
        senderId: currentUid,
        type: payload.type,
        text: payload.text,
        mediaUrl: payload.mediaUrl || '',
        audioDurationSec: payload.audioDurationSec || 0,
        readBy: [currentUid, match.partnerProfile?.uid || ''],
        localTimestampMs: Date.now(),
      };

      const preview =
        payload.type === 'image'
          ? 'Shared a photo'
          : payload.type === 'voice'
            ? `Voice message (${payload.audioDurationSec || 2}s)`
            : payload.text;

      setDemoMessagesByMatch((prev) => ({
        ...prev,
        [match.id]: [...(prev[match.id] || []), msg],
      }));
      setDemoMatches((prev) =>
        prev.map((m) =>
          m.id === match.id
            ? { ...m, lastMessageText: preview, lastMessageSenderId: currentUid }
            : m
        )
      );

      // Simulate realistic reply from synthetic demo match
      const partner = match.partnerProfile;
      if (partner) {
        setDemoTypingMatchId(match.id);
        setTimeout(() => {
          const replies = DEMO_REPLIES[partner.uid] || [
            `Really glad we matched! Tell me more about what you are into lately.`,
          ];
          const existingCount = (demoMessagesByMatch[match.id] || []).length;
          const replyText = replies[existingCount % replies.length];
          const replyMsg: ChatMessage = {
            id: `demo_reply_${Date.now()}`,
            matchId: match.id,
            senderId: partner.uid,
            type: 'text',
            text: replyText,
            mediaUrl: '',
            audioDurationSec: 0,
            readBy: [partner.uid, currentUid],
            localTimestampMs: Date.now(),
          };
          setDemoTypingMatchId(null);
          setDemoMessagesByMatch((prev) => ({
            ...prev,
            [match.id]: [...(prev[match.id] || []), replyMsg],
          }));
          setDemoMatches((prev) =>
            prev.map((m) =>
              m.id === match.id
                ? {
                    ...m,
                    lastMessageText: replyText,
                    lastMessageSenderId: partner.uid,
                    unreadByA: selectedMatchId === match.id ? 0 : 1,
                  }
                : m
            )
          );
        }, 1250);
      }
      return;
    }

    if (!activeProfile) return;

    const queueOfflineMessage = () => {
      const queuedMsg: ChatMessage & { matchSnapshot: MutualMatch } = {
        id: `queued_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        matchId: match.id,
        senderId: activeProfile.uid,
        type: payload.type,
        text: payload.text,
        mediaUrl: payload.mediaUrl || '',
        audioDurationSec: payload.audioDurationSec || 0,
        readBy: [activeProfile.uid],
        localTimestampMs: Date.now(),
        deliveryStatus: 'queued',
        matchSnapshot: match,
      };
      setPendingQueue((prev) => [...prev, queuedMsg]);
      showToast("You're offline. Message queued and will send when reconnected.");
    };

    if (!isOnline) {
      queueOfflineMessage();
      return;
    }

    try {
      await sendChatMessage({
        match,
        senderUid: activeProfile.uid,
        senderName: activeProfile.displayName,
        ...payload,
      });
    } catch (err) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        queueOfflineMessage();
        return;
      }
      throw err;
    }
  };

  const handleTypingChange = (match: MutualMatch, isTyping: boolean) => {
    if (match.id.startsWith('demo_match_') || isPreviewMode || !activeProfile) return;
    void setTypingStatus(match.id, isTyping ? activeProfile.uid : '');
  };

  const handleUnmatch = async (match: MutualMatch) => {
    if (match.id.startsWith('demo_match_') || isPreviewMode) {
      setDemoMatches((prev) => prev.filter((m) => m.id !== match.id));
      if (selectedMatchId === match.id) setSelectedMatchId(null);
      showToast('Connection unmatched.');
      return;
    }
    await unmatchConnection(match.id);
    if (selectedMatchId === match.id) setSelectedMatchId(null);
    showToast('Connection unmatched.');
  };

  const handleConfirmBlock = async () => {
    if (!blockTarget) return;
    if (isPreviewMode || blockTarget.isDemo) {
      setBlockedUsers((prev) => [
        ...prev,
        { blockerUid: currentUid, blockedUid: blockTarget.uid, reason: 'Blocked by user' },
      ]);
      setDemoMatches((prev) => prev.filter((m) => m.partnerProfile?.uid !== blockTarget.uid));
      if (selectedMatch?.partnerProfile?.uid === blockTarget.uid) setSelectedMatchId(null);
      showToast(`${blockTarget.displayName} has been blocked.`);
      return;
    }
    if (!activeProfile) return;
    await blockUser(activeProfile.uid, blockTarget.uid, 'Blocked from profile or chat');
    setBlockedUsers((prev) => [
      ...prev,
      { blockerUid: activeProfile.uid, blockedUid: blockTarget.uid, reason: 'Blocked by user' },
    ]);
    if (selectedMatch?.partnerProfile?.uid === blockTarget.uid) setSelectedMatchId(null);
    showToast(`${blockTarget.displayName} has been blocked.`);
  };

  const handleReportSubmit = async (
    category: ReportCategory,
    details: string,
    alsoBlock: boolean,
    reportedMessageExcerpt?: string
  ) => {
    if (!reportContext) return;
    const target = reportContext.target;
    const rate = checkRateLimit(`report_${currentUid}`, 5, 3600_000);
    if (!rate.allowed) {
      throw new Error('Report limit reached. Please try again later.');
    }

    if (!isPreviewMode && activeProfile && !target.isDemo) {
      await submitSafetyReport(
        activeProfile.uid,
        target.uid,
        category,
        details,
        reportedMessageExcerpt || reportContext.excerpt || ''
      );
    }

    if (alsoBlock) {
      if (isPreviewMode || target.isDemo) {
        setBlockedUsers((prev) => [
          ...prev,
          { blockerUid: currentUid, blockedUid: target.uid, reason: `Reported: ${category}` },
        ]);
      } else if (activeProfile) {
        await blockUser(activeProfile.uid, target.uid, `Reported: ${category}`);
        setBlockedUsers((prev) => [
          ...prev,
          { blockerUid: activeProfile.uid, blockedUid: target.uid, reason: `Reported: ${category}` },
        ]);
      }
    }
    showToast('Safety report submitted. Thank you for keeping VYBEMATE safe.');
  };

  const handleTogglePush = async (): Promise<string> => {
    if (!activePrivate) return '';
    if (activePrivate.pushEnabled) {
      if (!isPreviewMode && firebaseUser) {
        await updatePushSettings(firebaseUser.uid, false, '');
      }
      setMyPrivate({ ...activePrivate, pushEnabled: false, fcmToken: '' });
      return 'Push notifications turned off.';
    }

    const res = await requestPushNotifications();
    if (res.granted) {
      if (!isPreviewMode && firebaseUser) {
        await updatePushSettings(firebaseUser.uid, true, res.fcmToken);
      }
      setMyPrivate({ ...activePrivate, pushEnabled: true, fcmToken: res.fcmToken });
    }
    return res.note;
  };

  const handleSendSupportMessage = async (text: string) => {
    if (!activeProfile) return;
    if (isPreviewMode) {
      const userMsg: SupportMessage = {
        id: `demo_sup_${Date.now()}`,
        threadUid: activeProfile.uid,
        senderUid: activeProfile.uid,
        senderRole: 'user',
        senderName: activeProfile.displayName,
        text,
        localTimestampMs: Date.now(),
      };
      setDemoSupportMessages((prev) => [...prev, userMsg]);
      setTimeout(() => {
        setDemoSupportMessages((prev) => [
          ...prev,
          {
            id: `demo_sup_reply_${Date.now()}`,
            threadUid: activeProfile.uid,
            senderUid: 'vybemate_support',
            senderRole: 'support',
            senderName: 'VYBEMATE Support',
            text: 'Thanks for reaching out to VYBEMATE Support! Sign in with a verified account to connect directly with our live Admin Inbox.',
            localTimestampMs: Date.now(),
          },
        ]);
      }, 900);
      return;
    }
    await sendUserSupportMessage(activeProfile, text);
  };

  const handleSignOut = async () => {
    if (isPreviewMode) {
      setIsPreviewMode(false);
      setMyProfile(null);
      setMyPrivate(null);
      setScreen('welcome');
      return;
    }
    if (firebaseUser) {
      await updateUserPresence(firebaseUser.uid, false);
    }
    await signOut(auth);
    setMyProfile(null);
    setMyPrivate(null);
    setScreen('welcome');
  };

  const isAdminEligible = Boolean(
    firebaseUser?.email &&
      (firebaseUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase() ||
        firebaseUser.email.toLowerCase() === 'admin@vybemate.app')
  );

  // Loading Splash Screen (Branded for Installed Standalone PWA Launch)
  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-4 p-6 text-center">
        <img
          src="/pwa-192x192.png"
          alt="VYBEMATE"
          className="w-16 h-16 rounded-2xl shadow-[0_14px_30px_-10px_rgba(112,71,235,0.45)]"
        />
        <div className="space-y-1">
          <span className="font-display text-2xl font-extrabold tracking-tight text-[#7047EB] block">
            VYBEMATE
          </span>
          <p className="text-xs font-medium text-[#5B5675]">
            Find Your Vibe. Make Your Connection.
          </p>
        </div>
        <Loader2 className="w-5 h-5 animate-spin text-[#7047EB] mt-1" />
      </div>
    );
  }

  // Dedicated Super Admin Portal (Accessible from Welcome, Auth, or Settings)
  if (screen === 'admin') {
    return (
      <AdminDashboard
        firebaseUser={firebaseUser}
        onExit={() => setScreen(activeProfile ? 'discover' : 'welcome')}
      />
    );
  }

  // Unauthenticated Screens
  if (!firebaseUser?.emailVerified && !isPreviewMode) {
    if (screen === 'auth') {
      return (
        <>
          <OfflineStatusBanner isOnline={isOnline} />
          <AuthScreen
            onBack={() => setScreen('welcome')}
            onExplorePreview={handleEnterPreview}
            onOpenAdmin={() => setScreen('admin')}
          />
          <PWAInstallBanner />
        </>
      );
    }
    return (
      <>
        <OfflineStatusBanner isOnline={isOnline} />
        <WelcomeScreen
          onGetStarted={() => setScreen('auth')}
          onExplorePreview={handleEnterPreview}
          onOpenAdmin={() => setScreen('admin')}
        />
        <PWAInstallBanner />
      </>
    );
  }

  // Onboarding Screens for Signed-in Users Without Profile
  if (!isPreviewMode && firebaseUser?.emailVerified && (!myProfile || !myPrivate)) {
    if (!verifiedAge || screen === 'age-gate') {
      return (
        <AgeGateScreen
          userEmail={firebaseUser.email || ''}
          onVerified={(data) => {
            setVerifiedAge(data);
            setScreen('create-profile');
          }}
          onSignOut={handleSignOut}
        />
      );
    }
    return (
      <ProfileSetupScreen
        uid={firebaseUser.uid}
        email={firebaseUser.email || ''}
        initialDisplayName={firebaseUser.displayName || ''}
        verifiedAge={verifiedAge}
        onComplete={(pub, priv) => {
          setMyProfile(pub);
          setMyPrivate(priv);
          setScreen('discover');
        }}
      />
    );
  }

  if (!activeProfile || !activePrivate) {
    return null;
  }

  // Account Suspension Gate (Allows appealing to VYBEMATE Support or Signing Out)
  if (!isPreviewMode && activeProfile.accountStatus === 'suspended' && screen !== 'support') {
    return (
      <div className="min-h-screen bg-[#FAFAFC] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-white rounded-3xl border border-rose-200 p-7 sm:p-8 text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-extrabold text-[#141122]">
            Account Suspended
          </h1>
          <p className="text-sm text-[#5B5675] leading-relaxed">
            Your VYBEMATE account has been temporarily suspended by Trust &amp; Safety.
          </p>
          {activeProfile.suspensionReason && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              Reason: {activeProfile.suspensionReason}
            </div>
          )}
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setScreen('support')}
              className="w-full h-11 rounded-xl bg-[#7047EB] text-white text-xs sm:text-sm font-semibold hover:bg-[#5E35D8] cursor-pointer"
            >
              Contact VYBEMATE Support
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full h-11 rounded-xl border border-[#EAE6F5] text-xs sm:text-sm font-semibold text-[#5B5675] hover:bg-[#FAFAFC] cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const selectedQueuedMessages = selectedMatch
    ? pendingQueue.filter((q) => q.matchId === selectedMatch.id)
    : [];

  const activeMessages = selectedMatch
    ? selectedMatch.id.startsWith('demo_match_') || isPreviewMode
      ? demoMessagesByMatch[selectedMatch.id] || []
      : [...firestoreMessages, ...selectedQueuedMessages]
    : [];

  const typingActive = Boolean(
    selectedMatch &&
      ((selectedMatch.id.startsWith('demo_match_') && demoTypingMatchId === selectedMatch.id) ||
        (selectedMatch.typingUid && selectedMatch.typingUid !== currentUid))
  );

  const hydratedBlockedUsers = blockedUsers.map((b) => {
    const found =
      firestoreProfiles.find((p) => p.uid === b.blockedUid) ||
      DEMO_PROFILES.find((p) => p.uid === b.blockedUid);
    return {
      ...b,
      displayName: found?.displayName,
      username: found?.username,
    };
  });

  const navItems: {
    id: AppScreen;
    label: string;
    icon: typeof Compass;
    badge?: number;
  }[] = [
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'likes', label: 'Likes', icon: Heart, badge: incomingLikeProfiles.length },
    { id: 'matches', label: 'Matches', icon: MessageCircle, badge: totalUnreadMessages },
    { id: 'notifications', label: 'Alerts', icon: Bell, badge: totalUnreadNotifs },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  const activeNavTab: AppScreen =
    screen === 'chat'
      ? 'matches'
      : screen === 'edit-profile' || screen === 'settings'
        ? 'profile'
        : screen;

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-[#141122] flex flex-col lg:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex lg:w-[256px] lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#EAE6F5] px-5 py-7 justify-between z-30">
        <div className="space-y-8">
          <div className="px-2">
            <button
              type="button"
              onClick={() => setScreen('discover')}
              className="font-display text-xl font-extrabold tracking-tight text-[#7047EB] cursor-pointer"
            >
              VYBEMATE
            </button>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNavTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'matches') setSelectedMatchId(null);
                    setScreen(item.id);
                  }}
                  className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between text-sm font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#F1ECFF] text-[#4E2BC4]'
                      : 'text-[#5B5675] hover:bg-[#FAFAFC] hover:text-[#141122]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-5 h-5" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="min-w-[22px] h-5 px-1.5 rounded-full bg-[#7047EB] text-white text-[11px] font-bold font-mono-tabular flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setScreen('settings')}
              className={`w-full px-3.5 py-3 rounded-2xl flex items-center gap-3 text-sm font-semibold transition-all cursor-pointer ${
                screen === 'settings'
                  ? 'bg-[#F1ECFF] text-[#4E2BC4]'
                  : 'text-[#5B5675] hover:bg-[#FAFAFC] hover:text-[#141122]'
              }`}
            >
              <Settings className="w-5 h-5" />
              Settings & Privacy
            </button>

            <button
              type="button"
              onClick={() => setScreen('support')}
              className={`w-full px-3.5 py-3 rounded-2xl flex items-center justify-between text-sm font-semibold transition-all cursor-pointer ${
                screen === 'support'
                  ? 'bg-[#F1ECFF] text-[#4E2BC4]'
                  : 'text-[#5B5675] hover:bg-[#FAFAFC] hover:text-[#141122]'
              }`}
            >
              <span className="flex items-center gap-3">
                <Headphones className="w-5 h-5" />
                VYBEMATE Support
              </span>
              {(supportThread?.unreadByUser || 0) > 0 && (
                <span className="min-w-[22px] h-5 px-1.5 rounded-full bg-[#7047EB] text-white text-[11px] font-bold font-mono-tabular flex items-center justify-center">
                  {supportThread?.unreadByUser}
                </span>
              )}
            </button>

            {isAdminEligible && (
              <button
                type="button"
                onClick={() => setScreen('admin')}
                className="w-full px-3.5 py-3 rounded-2xl flex items-center gap-3 text-sm font-semibold text-[#141122] bg-[#F7F4FF] hover:bg-[#EDE6FF] transition-all cursor-pointer"
              >
                <Shield className="w-5 h-5 text-[#7047EB]" />
                Admin Dashboard
              </button>
            )}
          </nav>
        </div>

        <div className="space-y-3">
          {isPreviewMode && (
            <button
              type="button"
              onClick={() => {
                setIsPreviewMode(false);
                setScreen('auth');
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#7047EB] text-white text-xs font-semibold hover:bg-[#5E35D8] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Sign In to Save Data
            </button>
          )}

          <button
            type="button"
            onClick={() => setScreen('profile')}
            className="w-full p-2.5 rounded-2xl border border-[#EAE6F5] bg-[#FAFAFC] hover:bg-[#F7F4FF] flex items-center gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0">
              <AvatarImg
                src={activeProfile.avatarUrl}
                alt={activeProfile.displayName}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-xs font-bold text-[#141122] truncate">
                {activeProfile.displayName}
              </p>
              <p className="text-[11px] text-[#5B5675] truncate">
                @{activeProfile.username}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar (compact <= 56px) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-white/90 backdrop-blur-md border-b border-[#EAE6F5] px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setScreen('discover')}
          className="font-display text-lg font-extrabold tracking-tight text-[#7047EB] cursor-pointer"
        >
          VYBEMATE
        </button>

        <div className="flex items-center gap-2">
          {isPreviewMode && (
            <button
              type="button"
              onClick={() => {
                setIsPreviewMode(false);
                setScreen('auth');
              }}
              className="px-3 py-1.5 rounded-xl bg-[#7047EB] text-white text-xs font-semibold cursor-pointer"
            >
              Sign In
            </button>
          )}
          <button
            type="button"
            onClick={() => setScreen('settings')}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#5B5675] hover:text-[#141122] cursor-pointer"
            aria-label="Settings and privacy"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-[256px] pb-24 lg:pb-10">
        <OfflineStatusBanner
          isOnline={isOnline}
          pendingCount={pendingQueue.length}
          justSyncedCount={justSyncedCount}
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {screen === 'discover' && (
            <DiscoverView
              profiles={discoverQueue}
              currentUserInterests={activeProfile.interests}
              loading={loadingDiscover}
              onAction={handleDiscoveryAction}
              onResetDemoDeck={() => {
                setDemoActions({});
                showToast('Demo profiles refreshed.');
              }}
              onBlockRequest={(p) => setBlockTarget(p)}
              onReportRequest={(p) => setReportContext({ target: p })}
            />
          )}

          {screen === 'likes' && (
            <LikesView
              incomingLikes={incomingLikeProfiles}
              sentLikes={sentLikeProfiles}
              loading={loadingDiscover}
              onLikeBack={(p) => void handleDiscoveryAction(p, 'like')}
              onPassIncoming={(p) => void handleDiscoveryAction(p, 'pass')}
              onGoDiscover={() => setScreen('discover')}
            />
          )}

          {(screen === 'matches' || screen === 'chat') && (
            <MatchesChatView
              currentUid={currentUid}
              matches={allMatches}
              selectedMatchId={selectedMatchId}
              messages={activeMessages}
              typingActive={typingActive}
              readReceiptsEnabled={activePrivate.readReceipts}
              isOnline={isOnline}
              onSelectMatch={(id) => {
                setSelectedMatchId(id);
                setScreen(id ? 'chat' : 'matches');
              }}
              onSendMessage={handleSendMessage}
              onTypingChange={handleTypingChange}
              onUnmatch={handleUnmatch}
              onBlockRequest={(p) => setBlockTarget(p)}
              onReportRequest={(p, excerpt) => setReportContext({ target: p, excerpt })}
              onGoDiscover={() => setScreen('discover')}
            />
          )}

          {screen === 'notifications' && (
            <NotificationsView
              notifications={allNotifications}
              onNotificationClick={(notif) => {
                if (!notif.read) {
                  if (notif.id.startsWith('demo_') || notif.id.startsWith('notif_match_') || isPreviewMode) {
                    setDemoNotifs((prev) =>
                      prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n))
                    );
                  } else {
                    void markNotificationRead(notif.id);
                  }
                }
                if (notif.type === 'like') setScreen('likes');
                if (notif.type === 'match' || notif.type === 'message') {
                  if (notif.relatedId) setSelectedMatchId(notif.relatedId);
                  setScreen('chat');
                }
                if (notif.type === 'support') setScreen('support');
              }}
              onMarkAllRead={() => {
                setDemoNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
                if (!isPreviewMode) void markAllNotificationsRead(firestoreNotifs);
              }}
            />
          )}

          {screen === 'profile' && (
            <ProfileView
              profile={activeProfile}
              isPreviewMode={isPreviewMode}
              onEditProfile={() => setScreen('edit-profile')}
              onOpenSettings={() => setScreen('settings')}
            />
          )}

          {screen === 'edit-profile' && (
            <EditProfileView
              profile={activeProfile}
              isPreviewMode={isPreviewMode}
              onCancel={() => setScreen('profile')}
              onSave={async (updates) => {
                if (isPreviewMode) {
                  setMyProfile({ ...activeProfile, ...updates });
                  setScreen('profile');
                  showToast('Preview profile updated.');
                  return;
                }
                await updateUserProfile(activeProfile.uid, activeProfile.username, updates);
                setMyProfile({ ...activeProfile, ...updates });
                setScreen('profile');
                showToast('Profile saved to Cloud Firestore.');
              }}
            />
          )}

          {screen === 'settings' && (
            <SettingsView
              isPreviewMode={isPreviewMode}
              isAdminEligible={isAdminEligible}
              publicProfile={activeProfile}
              privateAccount={activePrivate}
              blockedUsers={hydratedBlockedUsers}
              onBack={() => setScreen('profile')}
              onUpdatePrivacy={async (next) => {
                if (isPreviewMode) {
                  setMyPrivate({ ...activePrivate, ...next });
                  setMyProfile({
                    ...activeProfile,
                    showLocation: next.showLocation,
                    discoverable: next.discoverable,
                  });
                  showToast('Privacy settings updated.');
                  return;
                }
                await updatePrivacySettings(activeProfile.uid, next);
                setMyPrivate({ ...activePrivate, ...next });
                setMyProfile({
                  ...activeProfile,
                  showLocation: next.showLocation,
                  discoverable: next.discoverable,
                });
                showToast('Privacy settings saved.');
              }}
              onTogglePush={handleTogglePush}
              onOpenSupport={() => setScreen('support')}
              onOpenAdmin={() => setScreen('admin')}
              onUnblock={async (targetUid) => {
                if (!isPreviewMode && !targetUid.startsWith('demo_')) {
                  await unblockUser(activeProfile.uid, targetUid);
                }
                setBlockedUsers((prev) => prev.filter((b) => b.blockedUid !== targetUid));
                showToast('User unblocked.');
              }}
              onSignOut={() => void handleSignOut()}
              onDeleteAccount={async () => {
                if (!firebaseUser) return;
                await deleteEntireAccount(firebaseUser, activeProfile);
                setMyProfile(null);
                setMyPrivate(null);
                setScreen('welcome');
              }}
              onPromptSignIn={() => {
                setIsPreviewMode(false);
                setScreen('auth');
              }}
            />
          )}

          {screen === 'support' && (
            <SupportView
              currentUser={activeProfile}
              thread={supportThread}
              messages={isPreviewMode ? demoSupportMessages : supportMessages}
              isPreviewMode={isPreviewMode}
              onBack={() =>
                setScreen(activeProfile.accountStatus === 'suspended' ? 'profile' : 'settings')
              }
              onSendMessage={handleSendSupportMessage}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-16 pb-safe bg-white/95 backdrop-blur-md border-t border-[#EAE6F5] grid grid-cols-5 items-center px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNavTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'matches') setSelectedMatchId(null);
                setScreen(item.id);
              }}
              className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                isActive ? 'text-[#7047EB]' : 'text-[#5B5675]'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#7047EB] text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <MatchCelebrationModal
        matchedUser={celebratingMatch?.profile || null}
        currentUserAvatar={activeProfile.avatarUrl}
        onStartChat={() => {
          if (celebratingMatch) {
            setSelectedMatchId(celebratingMatch.matchId);
            setCelebratingMatch(null);
            setScreen('chat');
          }
        }}
        onKeepDiscovering={() => setCelebratingMatch(null)}
      />

      <BlockConfirmModal
        target={blockTarget}
        onClose={() => setBlockTarget(null)}
        onConfirm={handleConfirmBlock}
      />

      <ReportModal
        target={reportContext?.target || null}
        reportedMessageExcerpt={reportContext?.excerpt}
        onClose={() => setReportContext(null)}
        onSubmit={handleReportSubmit}
      />

      <PWAInstallBanner hasBottomNav />

      {/* Clean Non-Intrusive Toast */}
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 right-5 z-50 bg-[#141122] text-white text-xs font-medium px-4 py-3 rounded-2xl shadow-lg max-w-xs">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
