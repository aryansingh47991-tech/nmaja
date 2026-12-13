import { getApp } from 'firebase/app';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';

export interface NotificationRouteOptions {
  matchId?: string;
  screen?: string;
}

async function getActiveServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing) return existing;
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 1500)),
    ]);
  } catch {
    return undefined;
  }
}

export async function requestPushNotifications(): Promise<{
  granted: boolean;
  fcmToken: string;
  note: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      granted: false,
      fcmToken: '',
      note: 'Browser notifications are not supported in this environment.',
    };
  }

  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return {
      granted: false,
      fcmToken: '',
      note: 'Notification permission was declined in your browser.',
    };
  }

  let fcmToken = '';
  try {
    const supported = await isSupported();
    if (supported) {
      const messaging = getMessaging(getApp());
      const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
      const serviceWorkerRegistration = await getActiveServiceWorkerRegistration();
      if (vapidKey) {
        fcmToken =
          (await getToken(messaging, {
            vapidKey,
            ...(serviceWorkerRegistration ? { serviceWorkerRegistration } : {}),
          })) || '';
      }
    }
  } catch {
    // FCM VAPID key optional in preview environments; Service Worker web notifications still active
  }

  return {
    granted: true,
    fcmToken,
    note: fcmToken
      ? 'Firebase Cloud Messaging & PWA push alerts enabled.'
      : 'PWA push alerts enabled for matches, messages, and VYBEMATE Support.',
  };
}

export function triggerBrowserNotification(
  title: string,
  body: string,
  options?: NotificationRouteOptions
) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const targetUrl = options?.matchId
    ? `/?matchId=${encodeURIComponent(options.matchId)}`
    : options?.screen
      ? `/?screen=${encodeURIComponent(options.screen)}`
      : '/';

  const notifOptions: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: options?.matchId ? `vybemate-match-${options.matchId}` : `vybemate-${Date.now()}`,
    data: {
      url: targetUrl,
      matchId: options?.matchId || '',
      screen: options?.screen || '',
    },
  };

  void getActiveServiceWorkerRegistration().then((reg) => {
    if (reg && typeof reg.showNotification === 'function') {
      return reg.showNotification(title, notifOptions).catch(() => {});
    }
    try {
      const n = new Notification(title, notifOptions);
      n.onclick = () => {
        window.focus();
        window.dispatchEvent(
          new CustomEvent('vybemate:open-route', {
            detail: {
              matchId: options?.matchId || '',
              screen: options?.screen || '',
            },
          })
        );
        n.close();
      };
    } catch {
      // Ignore restricted iframe contexts
    }
    return undefined;
  });
}

export function subscribeForegroundPush(
  onIncoming: (payload: { title: string; body: string; matchId?: string; screen?: string }) => void
): () => void {
  let active = true;
  let unsubscribeFn: (() => void) | null = null;

  void isSupported()
    .then((supported) => {
      if (!supported || !active) return;
      const messaging = getMessaging(getApp());
      unsubscribeFn = onMessage(messaging, (payload) => {
        const title = payload.notification?.title || payload.data?.title || 'VYBEMATE';
        const body = payload.notification?.body || payload.data?.body || 'New activity on VYBEMATE';
        const matchId = payload.data?.matchId;
        const screen = payload.data?.screen;
        onIncoming({ title, body, matchId, screen });
      });
    })
    .catch(() => {
      // Ignore when messaging is unsupported in current context
    });

  return () => {
    active = false;
    unsubscribeFn?.();
  };
}
