// Notification choices, kept on this device. They control the alerts Mango
// shows inside the app: the weekly Spending Pulse reminder and budget alerts.
const KEY = 'mango.notificationPrefs';
const PULSE_SEEN_KEY = 'mango.pulse.seenWeek';

export interface NotificationPrefs {
  weeklyPulse: boolean;
  budgetAlerts: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = { weeklyPulse: true, budgetAlerts: true };

export function loadNotificationPrefs(): NotificationPrefs {
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_NOTIFICATION_PREFS, ...JSON.parse(raw) } : DEFAULT_NOTIFICATION_PREFS;
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

export function saveNotificationPrefs(prefs: NotificationPrefs): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* storage unavailable */
  }
}

export function pulseSeenWeek(): string | null {
  try {
    return window.localStorage.getItem(PULSE_SEEN_KEY);
  } catch {
    return null;
  }
}

export function markPulseSeen(week: string): void {
  try {
    window.localStorage.setItem(PULSE_SEEN_KEY, week);
  } catch {
    /* storage unavailable */
  }
}
