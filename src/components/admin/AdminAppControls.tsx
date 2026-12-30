'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Download,
  Loader2,
  Share,
  Smartphone,
  X,
  AlertCircle,
} from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const ADMIN_PUSH_STORAGE_KEY = 'paramount_admin_push_active_v1';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface AdminPwaContextValue {
  isStandalone: boolean;
  isIos: boolean;
  canOneTapInstall: boolean;
  notifPermission: NotificationPermission | 'unsupported';
  pushSubscribed: boolean;
  busyAction: 'install' | 'notify' | 'test' | 'disable' | null;
  statusMsg: { type: 'success' | 'info' | 'error'; text: string } | null;
  clearStatus: () => void;
  installApp: () => Promise<void>;
  activateNotifications: () => Promise<void>;
  sendTestNotification: () => Promise<void>;
  disableNotifications: () => Promise<void>;
  openInstallGuide: () => void;
}

const AdminPwaContext = createContext<AdminPwaContextValue | null>(null);

export function useAdminPwa() {
  const ctx = useContext(AdminPwaContext);
  if (!ctx) {
    throw new Error('useAdminPwa must be used inside AdminPwaProvider');
  }
  return ctx;
}

export const AdminPwaProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [canOneTapInstall, setCanOneTapInstall] = useState(false);
  const [notifPermission, setNotifPermission] = useState<
    NotificationPermission | 'unsupported'
  >('default');
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [busyAction, setBusyAction] = useState<
    'install' | 'notify' | 'test' | 'disable' | null
  >(null);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const [showGuideModal, setShowGuideModal] = useState(false);

  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Detect standalone PWA mode (Android Chrome, Desktop Chrome/Edge, iOS Safari)
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    // Detect iOS / iPadOS Safari
    const ua = navigator.userAgent || '';
    const iosDevice =
      /iphone|ipad|ipod/i.test(ua) ||
      (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    setIsIos(iosDevice);

    // Check Notification API permission
    if ('Notification' in window) {
      setNotifPermission(Notification.permission);
    } else {
      setNotifPermission('unsupported');
    }

    // Ensure Admin manifest is linked even on client-side navigations
    const manifestLink = document.querySelector('link[rel="manifest"]');
    if (manifestLink && manifestLink.getAttribute('href') !== '/admin-manifest.json') {
      manifestLink.setAttribute('href', '/admin-manifest.json');
    }

    // Register Service Worker proactively so install prompt & push work immediately
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => reg.pushManager?.getSubscription())
        .then((sub) => {
          const markedAdmin =
            localStorage.getItem(ADMIN_PUSH_STORAGE_KEY) === '1';
          if (sub && Notification.permission === 'granted' && markedAdmin) {
            setPushSubscribed(true);
          }
        })
        .catch(() => {
          // Ignore SW registration failures in restricted/incognito contexts
        });
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setCanOneTapInstall(true);
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setCanOneTapInstall(false);
      setIsStandalone(true);
      setShowGuideModal(false);
      setStatusMsg({
        type: 'success',
        text: 'Paramount Admin has been added to your home screen.',
      });
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const clearStatus = useCallback(() => setStatusMsg(null), []);
  const openInstallGuide = useCallback(() => setShowGuideModal(true), []);

  const installApp = useCallback(async () => {
    setStatusMsg(null);
    if (isStandalone) {
      setStatusMsg({
        type: 'info',
        text: 'Paramount Admin is already installed on your home screen.',
      });
      return;
    }

    const promptEvent = deferredPromptRef.current;
    if (promptEvent) {
      setBusyAction('install');
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice.outcome === 'accepted') {
          deferredPromptRef.current = null;
          setCanOneTapInstall(false);
          setStatusMsg({
            type: 'success',
            text: 'Installing Paramount Admin to your home screen...',
          });
        } else {
          setStatusMsg({
            type: 'info',
            text: 'Installation cancelled. You can tap Add to Home Screen anytime.',
          });
        }
      } catch {
        setShowGuideModal(true);
      } finally {
        setBusyAction(null);
      }
      return;
    }

    // Fallback for iPhone/iPad Safari or browsers that don't expose beforeinstallprompt
    setShowGuideModal(true);
  }, [isStandalone]);

  const activateNotifications = useCallback(async () => {
    setStatusMsg(null);

    if (typeof window === 'undefined') return;

    // On iOS Safari outside Home Screen app, Web Push requires adding to Home Screen first
    if (isIos && !isStandalone && !('Notification' in window)) {
      setShowGuideModal(true);
      setStatusMsg({
        type: 'info',
        text: 'On iPhone/iPad, tap "Add to Home Screen" first, open Paramount Admin from your home screen, then activate notifications.',
      });
      return;
    }

    if (!('Notification' in window)) {
      setStatusMsg({
        type: 'error',
        text: 'This browser does not support notifications. Try Chrome, Edge, or Safari (via Home Screen on iOS).',
      });
      return;
    }

    setBusyAction('notify');
    try {
      let perm = Notification.permission;
      if (perm === 'default') {
        perm = await Notification.requestPermission();
        setNotifPermission(perm);
      }

      if (perm !== 'granted') {
        setStatusMsg({
          type: 'error',
          text: 'Notifications are blocked in your browser settings. Enable notifications for this site and try again.',
        });
        return;
      }

      // Subscribe device for background Web Push (works even when app/browser is closed)
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        await navigator.serviceWorker.ready;

        const cfgRes = await fetch('/api/push/subscribe', { cache: 'no-store' });
        const cfg = (await cfgRes.json().catch(() => ({}))) as {
          configured?: boolean;
          publicKey?: string;
        };

        if (cfg.configured && cfg.publicKey) {
          let sub = await reg.pushManager.getSubscription();
          if (!sub) {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(
                cfg.publicKey
              ) as unknown as BufferSource,
            });
          }

          const saveRes = await fetch('/api/push/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              subscription: sub.toJSON(),
              portal: 'admin',
              sendTest: true,
            }),
          });

          if (!saveRes.ok) {
            throw new Error('Could not register device for Admin push alerts.');
          }

          localStorage.setItem(ADMIN_PUSH_STORAGE_KEY, '1');
          setPushSubscribed(true);
          setStatusMsg({
            type: 'success',
            text: 'Admin notifications activated! A test alert was just sent to this device.',
          });
          return;
        }

        // Browser permission granted, fallback when VAPID keys are not configured on host yet
        await reg.showNotification('Admin Notifications Enabled — Paramount Place', {
          body: 'Browser alerts are active for staff reports and 24h+ escalated reservations.',
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          data: { url: '/admin' },
        });
        setStatusMsg({
          type: 'success',
          text: 'Browser notifications enabled. (Add VAPID keys to your hosting env vars for push alerts while the app is closed.)',
        });
        return;
      }

      // Simple Notification API fallback
      new Notification('Admin Notifications Enabled — Paramount Place', {
        body: 'Alerts are now active for Paramount Admin.',
        icon: '/icon-192.png',
      });
      setStatusMsg({
        type: 'success',
        text: 'Notifications enabled on this device.',
      });
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err?.message || 'Unable to activate notifications right now. Please try again.',
      });
    } finally {
      setBusyAction(null);
    }
  }, [isIos, isStandalone]);

  const sendTestNotification = useCallback(async () => {
    setStatusMsg(null);
    setBusyAction('test');
    try {
      if ('serviceWorker' in navigator && 'PushManager' in window) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          const res = await fetch('/api/push/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              subscription: sub.toJSON(),
              portal: 'admin',
              sendTest: true,
            }),
          });
          if (res.ok) {
            setStatusMsg({
              type: 'success',
              text: 'Test notification sent to this device.',
            });
            return;
          }
        }
        await reg.showNotification('Test Alert — Paramount Admin', {
          body: 'Admin notifications are working properly on this device.',
          icon: '/icon-192.png',
          badge: '/icon-192.png',
          data: { url: '/admin' },
        });
        setStatusMsg({ type: 'success', text: 'Test notification displayed.' });
        return;
      }

      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Test Alert — Paramount Admin', {
          body: 'Admin notifications are working properly on this device.',
          icon: '/icon-192.png',
        });
        setStatusMsg({ type: 'success', text: 'Test notification displayed.' });
      }
    } catch {
      setStatusMsg({
        type: 'error',
        text: 'Could not send test notification. Try activating notifications again.',
      });
    } finally {
      setBusyAction(null);
    }
  }, []);

  const disableNotifications = useCallback(async () => {
    setStatusMsg(null);
    setBusyAction('disable');
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('/sw.js');
        const sub = await reg?.pushManager?.getSubscription();
        if (sub) {
          await fetch('/api/push/subscribe', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          }).catch(() => {});
          await sub.unsubscribe().catch(() => {});
        }
      }
      localStorage.removeItem(ADMIN_PUSH_STORAGE_KEY);
      setPushSubscribed(false);
      setStatusMsg({
        type: 'info',
        text: 'Background push notifications turned off for this device.',
      });
    } finally {
      setBusyAction(null);
    }
  }, []);

  return (
    <AdminPwaContext.Provider
      value={{
        isStandalone,
        isIos,
        canOneTapInstall,
        notifPermission,
        pushSubscribed,
        busyAction,
        statusMsg,
        clearStatus,
        installApp,
        activateNotifications,
        sendTestNotification,
        disableNotifications,
        openInstallGuide,
      }}
    >
      {children}

      {/* Add-to-Home-Screen Guided Modal (iOS Safari / Desktop / Manual Install) */}
      {showGuideModal && (
        <div
          onClick={() => setShowGuideModal(false)}
          className="fixed inset-0 z-50 bg-[#1E293B]/65 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-[#E5D8B0] shadow-2xl max-w-md w-full overflow-hidden"
          >
            <div className="bg-[#1E293B] text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0A0A0A] border border-[#D4AF37]/60 p-1 flex items-center justify-center shrink-0">
                  <img
                    src="/logo.png"
                    alt="Paramount Admin"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#E5C158] font-semibold">
                    Install Admin App
                  </p>
                  <h2 className="text-base font-bold text-white">
                    Add Paramount Admin to Home Screen
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install guide"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs sm:text-sm text-[#1E293B]">
              {isIos ? (
                <div className="space-y-3">
                  <p className="text-[#334155]">
                    Follow these 3 quick steps in <strong>Safari</strong> on your iPhone or iPad:
                  </p>
                  <ol className="space-y-2.5">
                    <li className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#1E293B] text-[#E5C158] text-xs font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Tap the <strong className="inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 inline text-gold-700" /></strong> icon in Safari&rsquo;s toolbar.
                      </span>
                    </li>
                    <li className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#1E293B] text-[#E5C158] text-xs font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Scroll down and tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
                      </span>
                    </li>
                    <li className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#1E293B] text-[#E5C158] text-xs font-bold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>
                        Tap <strong>Add</strong>, then open <strong>Paramount Admin</strong> from your home screen and tap <strong>Activate Notifications</strong>.
                      </span>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[#334155]">
                    To pin <strong>Paramount Admin</strong> as a standalone app on your device:
                  </p>
                  <ol className="space-y-2.5">
                    <li className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#1E293B] text-[#E5C158] text-xs font-bold flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Open your browser menu (<strong>&#8942;</strong> on Android Chrome, or the <strong>Install</strong> icon in the desktop address bar).
                      </span>
                    </li>
                    <li className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#1E293B] text-[#E5C158] text-xs font-bold flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Tap <strong>&ldquo;Add to Home screen&rdquo;</strong> or <strong>&ldquo;Install app&rdquo;</strong>.
                      </span>
                    </li>
                    <li className="p-3 rounded-xl bg-[#FDF8E7] border border-[#E5D8B0] flex items-start gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#1E293B] text-[#E5C158] text-xs font-bold flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>
                        Confirm <strong>Install</strong> — tapping the icon will launch straight into <strong>Paramount Admin</strong>.
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1E293B] hover:bg-[#334155] text-[#E5C158] text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  Got It
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminPwaContext.Provider>
  );
};

/**
 * Full-width Admin App & Notification Quick-Setup Bar shown on /admin Overview
 */
export const AdminAppBanner: React.FC = () => {
  const {
    isStandalone,
    notifPermission,
    pushSubscribed,
    busyAction,
    statusMsg,
    clearStatus,
    installApp,
    activateNotifications,
    sendTestNotification,
    disableNotifications,
  } = useAdminPwa();

  const notificationsOn = pushSubscribed || notifPermission === 'granted';

  return (
    <div className="space-y-2.5">
      <div className="rounded-2xl bg-[#1E293B] text-[#FDF8E7] border border-[#D4AF37]/45 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0F172A] border border-[#D4AF37]/50 text-[#E5C158] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-sm sm:text-base font-bold text-white leading-tight">
              Paramount Admin App &amp; Alerts
            </p>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              Pin the Admin dashboard to your phone or desktop home screen and activate background alerts for staff reports and 24h+ escalated reservations.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Add to Home Screen Button */}
          {isStandalone ? (
            <span className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Added to Home Screen</span>
            </span>
          ) : (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void installApp()}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-[#E5C158]/40 text-[#FDF8E7] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'install' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#E5C158]" />
              ) : (
                <Download className="w-4 h-4 text-[#E5C158]" />
              )}
              <span>Add to Home Screen</span>
            </button>
          )}

          {/* Activate / Test / Disable Notifications */}
          {notificationsOn ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-semibold">
                <Bell className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {pushSubscribed ? 'Notifications Active' : 'Browser Alerts On'}
                </span>
              </span>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  pushSubscribed
                    ? void sendTestNotification()
                    : void activateNotifications()
                }
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'test' || busyAction === 'notify' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Bell className="w-3.5 h-3.5" />
                )}
                <span>{pushSubscribed ? 'Send Test' : 'Enable Push'}</span>
              </button>
              {pushSubscribed && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void disableNotifications()}
                  title="Turn off push notifications on this device"
                  className="inline-flex items-center gap-1 min-h-[40px] px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#CBD5E1] hover:text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-60"
                >
                  <BellOff className="w-3.5 h-3.5" />
                  <span className="sr-only sm:not-sr-only">Mute</span>
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void activateNotifications()}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#1E293B] text-xs font-bold transition-colors cursor-pointer shadow-sm disabled:opacity-60"
            >
              {busyAction === 'notify' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
              <span>Activate Notifications</span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : statusMsg.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-[#FBF5DF] border-[#E5D8B0] text-[#1E293B]'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : statusMsg.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <Bell className="w-4 h-4 text-gold-700 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </span>
          <button
            type="button"
            onClick={clearStatus}
            aria-label="Dismiss message"
            className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

/**
 * Compact App & Notifications buttons inside the Admin Sidebar / Mobile Drawer
 */
export const AdminSidebarAppControls: React.FC<{ onAction?: () => void }> = ({
  onAction,
}) => {
  const {
    isStandalone,
    notifPermission,
    pushSubscribed,
    busyAction,
    installApp,
    activateNotifications,
    sendTestNotification,
  } = useAdminPwa();

  const notificationsOn = pushSubscribed || notifPermission === 'granted';

  return (
    <div className="pt-4 border-t border-[#E5D8B0] space-y-2">
      <p className="px-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#475569]">
        Admin App &amp; Alerts
      </p>

      {!isStandalone && (
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => {
            onAction?.();
            void installApp();
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#FDF8E7] hover:bg-[#1E293B] hover:text-[#FDF8E7] border border-[#E5D8B0] text-xs font-semibold text-[#1E293B] transition-colors cursor-pointer disabled:opacity-60"
        >
          {busyAction === 'install' ? (
            <Loader2 className="w-4 h-4 animate-spin text-gold-700 shrink-0" />
          ) : (
            <Download className="w-4 h-4 text-gold-700 shrink-0" />
          )}
          <span className="truncate">Add to Home Screen</span>
        </button>
      )}

      <button
        type="button"
        disabled={busyAction !== null}
        onClick={() => {
          onAction?.();
          if (pushSubscribed) {
            void sendTestNotification();
          } else {
            void activateNotifications();
          }
        }}
        className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
          notificationsOn
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
            : 'bg-[#1E293B] border-[#1E293B] text-[#E5C158] hover:bg-[#334155]'
        }`}
      >
        {busyAction === 'notify' || busyAction === 'test' ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          <Bell className="w-4 h-4 shrink-0" />
        )}
        <span className="truncate">
          {pushSubscribed
            ? 'Alerts Active (Test)'
            : notificationsOn
            ? 'Enable Background Push'
            : 'Activate Notifications'}
        </span>
      </button>
    </div>
  );
};
