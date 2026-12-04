import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('expo-notifications', () => ({
  setNotificationHandler: vi.fn(),
  getPermissionsAsync: vi.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: vi.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: vi.fn(async () => 'native-notif-1'),
  cancelAllScheduledNotificationsAsync: vi.fn(async () => undefined),
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
}));

vi.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

import {
  ReadingNotificationService,
  formatReminderTime,
  parseReminderTime,
  REMINDER_ENABLED_KEY,
  REMINDER_TIME_KEY,
} from '@/src/features/plan/services/notificationService';

describe('ReadingNotificationService (System Notifications)', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  it('formata e faz parse de horários de lembrete com validação segura', () => {
    expect(formatReminderTime(8, 5)).toBe('08:05');
    expect(formatReminderTime(21, 30)).toBe('21:30');
    expect(parseReminderTime('07:30')).toEqual({ hour: 7, minute: 30 });
    expect(parseReminderTime('25:99')).toEqual({ hour: 8, minute: 0 });
    expect(parseReminderTime(null)).toEqual({ hour: 8, minute: 0 });
  });

  it('dispara notificação nativa do Windows via ponte Electron IPC quando disponível', async () => {
    const showNotification = vi.fn(async () => ({ ok: true }));
    const scheduleDailyReminder = vi.fn(async () => ({ ok: true, scheduled: true }));
    const cancelDailyReminder = vi.fn(async () => ({ ok: true }));

    (globalThis as { window?: unknown }).window = {
      electronAPI: {
        isElectron: true,
        showNotification,
        scheduleDailyReminder,
        cancelDailyReminder,
      },
    };

    const testResult = await ReadingNotificationService.sendTestDailyVerseNotification();
    expect(testResult.ok).toBe(true);
    expect(testResult.channel).toBe('electron');
    expect(showNotification).toHaveBeenCalledTimes(1);

    const scheduleId = await ReadingNotificationService.scheduleDailyReminder(19, 0);
    expect(scheduleId).toBe('electron-daily-19:00');
    expect(scheduleDailyReminder).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: true, hour: 19, minute: 0 })
    );

    await ReadingNotificationService.cancelDailyReminder();
    expect(cancelDailyReminder).toHaveBeenCalledTimes(1);
  });

  it('restaura lembrete diário salvo nas configurações locais ao iniciar o app', async () => {
    const scheduleDailyReminder = vi.fn(async () => ({ ok: true, scheduled: true }));
    (globalThis as { window?: unknown }).window = {
      electronAPI: {
        isElectron: true,
        showNotification: vi.fn(async () => ({ ok: true })),
        scheduleDailyReminder,
        cancelDailyReminder: vi.fn(async () => ({ ok: true })),
      },
    };

    const settingsMock = {
      get: vi.fn(async (key: string) => {
        if (key === REMINDER_ENABLED_KEY) return '1';
        if (key === REMINDER_TIME_KEY) return '21:00';
        return null;
      }),
    };

    await ReadingNotificationService.restoreSavedReminder(settingsMock);
    expect(scheduleDailyReminder).toHaveBeenCalledWith(
      expect.objectContaining({ enabled: true, hour: 21, minute: 0 })
    );
  });
});
