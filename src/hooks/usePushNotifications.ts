import { useState, useEffect, useCallback } from 'react';
import {
  PushNotifications,
  Token,
  PushNotificationSchema,
} from '@capacitor/push-notifications';

export interface PushNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface PushNotificationPermission {
  granted: boolean;
  denied: boolean;
  grantedPlaceholder?: string;
  deniedPlaceholder?: string;
}

export type NotificationType = 'event_reminder' | 'recommendation' | 'invoice_reminder' | 'bill_due';

export interface NotificationData {
  type: NotificationType;
  eventId?: string;
  eventTitle?: string;
  recommendationId?: string;
  invoiceId?: string;
  billId?: string;
}

export function usePushNotifications() {
  const [isRegistered, setIsRegistered] = useState(false);
  const [permission, setPermission] = useState<PushNotificationPermission>({
    granted: false,
    denied: false,
  });
  const [deviceToken, setDeviceToken] = useState<string | null>(null);

  useEffect(() => {
    checkPermission();
    addListeners();
    return () => {
      removeListeners();
    };
  }, []);

  const checkPermission = useCallback(async () => {
    const result = await PushNotifications.checkPermissions();
    setPermission({
      granted: result.receive === 'granted',
      denied: result.receive === 'denied',
    });
  }, []);

  const requestPermission = useCallback(async () => {
    const result = await PushNotifications.requestPermissions();
    const granted = result.receive === 'granted';
    setPermission({
      granted,
      denied: result.receive === 'denied',
    });
    return granted;
  }, []);

  const register = useCallback(async () => {
    try {
      await PushNotifications.register();
      setIsRegistered(true);
    } catch (error) {
      console.error('Failed to register for push notifications:', error);
    }
  }, []);

  const unregister = useCallback(async () => {
    try {
      await PushNotifications.removeAllListeners();
      setIsRegistered(false);
    } catch (error) {
      console.error('Failed to unregister from push notifications:', error);
    }
  }, []);

  const getToken = useCallback(async (): Promise<string | null> => {
    try {
      const result = await PushNotifications.getDeliveredNotifications() as { data?: Array<{ token: string }> };
      return result?.data?.[0]?.token || null;
    } catch {
      return null;
    }
  }, []);

  const addListeners = useCallback(() => {
    PushNotifications.addListener('registration', (token: Token) => {
      console.log('Push notification token:', token.value);
      setDeviceToken(token.value);
    });

    PushNotifications.addListener('registrationError', (error) => {
      console.error('Push notification registration error:', error);
    });

    PushNotifications.addListener('pushNotificationReceived', (notification: PushNotificationSchema) => {
      console.log('Push notification received:', notification);
    });

    PushNotifications.addListener('pushNotificationActionPerformed', (notification) => {
      console.log('Push notification action performed:', notification);
    });
  }, []);

  const removeListeners = useCallback(() => {
    PushNotifications.removeAllListeners();
  }, []);

  return {
    isRegistered,
    permission,
    deviceToken,
    requestPermission,
    register,
    unregister,
    checkPermission,
    getToken,
  };
}

export function useNotificationScheduler() {
  const scheduleEventReminder = useCallback(
    async (eventId: string, eventTitle: string, eventDate: Date, reminderMinutes: number = 60) => {
      const reminderTime = new Date(eventDate.getTime() - reminderMinutes * 60 * 1000);

      if (reminderTime <= new Date()) {
        console.log('Reminder time has already passed');
        return;
      }

      const payload: NotificationData = {
        type: 'event_reminder',
        eventId,
        eventTitle,
      };

      console.log('Scheduling event reminder:', {
        eventId,
        eventTitle,
        reminderTime: reminderTime.toISOString(),
        payload,
      });
    },
    []
  );

  const scheduleRecommendation = useCallback(
    async (recommendationId: string, title: string, body: string, scheduledDate?: Date) => {
      const payload: NotificationData = {
        type: 'recommendation',
        recommendationId,
      };

      console.log('Scheduling recommendation notification:', {
        recommendationId,
        title,
        body,
        scheduledDate: scheduledDate?.toISOString(),
        payload,
      });
    },
    []
  );

  return {
    scheduleEventReminder,
    scheduleRecommendation,
  };
}
