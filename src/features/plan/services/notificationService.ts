import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getDailyVerse } from '@/src/features/daily/utils/getDailyVerse';

export const REMINDER_ENABLED_KEY = 'daily_reminder_enabled';
export const REMINDER_TIME_KEY = 'daily_reminder_time';

export const REMINDER_PRESET_TIMES = ['07:00', '08:00', '12:00', '19:00', '21:00'] as const;

interface ElectronNotificationBridge {
  isElectron?: boolean;
  showNotification?: (payload: { title: string; body: string }) => Promise<{ ok: boolean; reason?: string }>;
  scheduleDailyReminder?: (payload: {
    enabled: boolean;
    hour: number;
    minute: number;
    title: string;
    body: string;
  }) => Promise<{ ok: boolean; scheduled: boolean }>;
  cancelDailyReminder?: () => Promise<{ ok: boolean }>;
}

interface MinimalSettingsStore {
  get: (key: string) => Promise<string | null>;
}

let webDailyInterval: ReturnType<typeof setInterval> | null = null;
let webLastFiredDateKey: string | null = null;
let nativeHandlerConfigured = false;

function getElectronBridge(): ElectronNotificationBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { electronAPI?: ElectronNotificationBridge };
  return win.electronAPI ?? null;
}

function ensureNativeNotificationHandler(): void {
  if (Platform.OS === 'web' || nativeHandlerConfigured) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    nativeHandlerConfigured = true;
  } catch {
    // Ignored in test environments without native module implementation
  }
}

export function formatReminderTime(hour: number, minute: number): string {
  const safeHour = Math.max(0, Math.min(23, Math.floor(hour)));
  const safeMin = Math.max(0, Math.min(59, Math.floor(minute)));
  return `${String(safeHour).padStart(2, '0')}:${String(safeMin).padStart(2, '0')}`;
}

export function parseReminderTime(value: string | null | undefined): { hour: number; minute: number } {
  if (!value) return { hour: 8, minute: 0 };
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return { hour: 8, minute: 0 };
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (Number.isNaN(hour) || Number.isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return { hour: 8, minute: 0 };
  }
  return { hour, minute };
}

export interface NotificationResult {
  ok: boolean;
  channel: 'electron' | 'web' | 'native' | 'unsupported';
  message: string;
}

export class ReadingNotificationService {
  static async requestPermissions(): Promise<boolean> {
    if (Platform.OS === 'web') {
      const electronBridge = getElectronBridge();
      if (electronBridge?.showNotification) {
        return true;
      }

      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (window.Notification.permission === 'granted') return true;
        if (window.Notification.permission === 'denied') return false;
        const result = await window.Notification.requestPermission();
        return result === 'granted';
      }

      return false;
    }

    ensureNativeNotificationHandler();
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    return finalStatus === 'granted';
  }

  static async sendImmediateNotification(
    title: string,
    body: string
  ): Promise<NotificationResult> {
    if (Platform.OS === 'web') {
      const electronBridge = getElectronBridge();
      if (electronBridge?.showNotification) {
        const res = await electronBridge.showNotification({ title, body });
        return res.ok
          ? { ok: true, channel: 'electron', message: 'Notificação enviada no sistema (Windows)!' }
          : { ok: false, channel: 'electron', message: 'Notificações não suportadas neste sistema.' };
      }

      if (typeof window !== 'undefined' && 'Notification' in window) {
        const granted = await this.requestPermissions();
        if (!granted) {
          return {
            ok: false,
            channel: 'web',
            message: 'Permissão de notificações bloqueada no navegador.',
          };
        }
        new window.Notification(title, { body });
        return { ok: true, channel: 'web', message: 'Notificação enviada no sistema!' };
      }

      return {
        ok: false,
        channel: 'unsupported',
        message: 'Este ambiente não suporta notificações do sistema.',
      };
    }

    ensureNativeNotificationHandler();
    const hasPermission = await this.requestPermissions();
    if (!hasPermission) {
      return {
        ok: false,
        channel: 'native',
        message: 'Ative a permissão de notificações nas configurações do aparelho.',
      };
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      trigger: null,
    });

    return { ok: true, channel: 'native', message: 'Notificação enviada no aparelho!' };
  }

  static async sendTestDailyVerseNotification(): Promise<NotificationResult> {
    const verse = getDailyVerse();
    const title = `Bíblia Go — ${verse.bookName} ${verse.chapter}:${verse.verse}`;
    const body = `“${verse.text}”`;
    return this.sendImmediateNotification(title, body);
  }

  static async scheduleDailyReminder(hour = 8, minute = 0): Promise<string | null> {
    const formatted = formatReminderTime(hour, minute);
    const title = 'Bíblia Go — Hora da Leitura';
    const body = `Mantenha sua sequência diária! Leia a passagem de hoje (${formatted}).`;

    if (Platform.OS === 'web') {
      const electronBridge = getElectronBridge();
      if (electronBridge?.scheduleDailyReminder) {
        const res = await electronBridge.scheduleDailyReminder({
          enabled: true,
          hour,
          minute,
          title,
          body,
        });
        return res.ok ? `electron-daily-${formatted}` : null;
      }

      const granted = await this.requestPermissions();
      if (!granted) return null;

      await this.cancelDailyReminder();
      webDailyInterval = setInterval(() => {
        const now = new Date();
        const dateKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
        if (
          now.getHours() === hour &&
          now.getMinutes() === minute &&
          webLastFiredDateKey !== dateKey
        ) {
          webLastFiredDateKey = dateKey;
          const todayVerse = getDailyVerse(now);
          new window.Notification(`Bíblia Go — ${todayVerse.bookName} ${todayVerse.chapter}:${todayVerse.verse}`, {
            body: `“${todayVerse.text}”`,
          });
        }
      }, 30 * 1000);

      return `web-daily-${formatted}`;
    }

    ensureNativeNotificationHandler();
    const hasPermission = await this.requestPermissions();
    if (!hasPermission) return null;

    await this.cancelDailyReminder();

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });

    return id;
  }

  static async cancelDailyReminder(): Promise<void> {
    if (Platform.OS === 'web') {
      const electronBridge = getElectronBridge();
      if (electronBridge?.cancelDailyReminder) {
        await electronBridge.cancelDailyReminder();
      }
      if (webDailyInterval) {
        clearInterval(webDailyInterval);
        webDailyInterval = null;
      }
      return;
    }

    await Notifications.cancelAllScheduledNotificationsAsync();
  }

  static async restoreSavedReminder(settingsRepo: MinimalSettingsStore): Promise<void> {
    try {
      const enabled = await settingsRepo.get(REMINDER_ENABLED_KEY);
      if (enabled === '1') {
        const savedTime = await settingsRepo.get(REMINDER_TIME_KEY);
        const { hour, minute } = parseReminderTime(savedTime);
        await this.scheduleDailyReminder(hour, minute);
      }
    } catch {
      // Ignore startup notification restore errors
    }
  }
}
