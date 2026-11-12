import { NextRequest, NextResponse } from 'next/server';
import { neon } from '@neondatabase/serverless';
import admin from 'firebase-admin';

const sql = neon(process.env.DATABASE_URL!);

if (!admin.apps.length) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '{}');
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

export type NotificationType = 'event_reminder' | 'recommendation' | 'invoice_reminder' | 'bill_due';

interface SendNotificationRequest {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, string>;
}

export async function POST(request: NextRequest) {
  try {
    const body: SendNotificationRequest = await request.json();
    const { userId, type, title, body: messageBody, data } = body;

    if (!userId || !type || !title || !messageBody) {
      return NextResponse.json(
        { error: 'Missing required fields: userId, type, title, body' },
        { status: 400 }
      );
    }

    const tokens = await sql`
      SELECT token, platform FROM device_tokens WHERE user_id = $1
    `;

    if (tokens.length === 0) {
      return NextResponse.json(
        { error: 'No device tokens found for user' },
        { status: 404 }
      );
    }

    const androidTokens = tokens.filter((t) => t.platform === 'android').map((t) => t.token);
    const iosTokens = tokens.filter((t) => t.platform === 'ios').map((t) => t.token);

    const results = {
      android: { sent: 0, failed: 0 },
      ios: { sent: 0, failed: 0 },
    };

    const notificationPayload = {
      notification: {
        title,
        body: messageBody,
      },
      data: {
        type,
        ...data,
      },
    };

    if (androidTokens.length > 0) {
      try {
        const androidResponse = await admin.messaging().sendEachForMulticast({
          tokens: androidTokens,
          ...notificationPayload,
        });
        results.android.sent = androidResponse.successCount;
        results.android.failed = androidResponse.failureCount;
      } catch (androidError) {
        console.error('FCM Android error:', androidError);
        results.android.failed = androidTokens.length;
      }
    }

    if (iosTokens.length > 0) {
      try {
        const iosResponse = await admin.messaging().sendEachForMulticast({
          tokens: iosTokens,
          ...notificationPayload,
          apns: {
            payload: {
              aps: {
                alert: {
                  title,
                  body: messageBody,
                },
                sound: 'default',
              },
            },
          },
        });
        results.ios.sent = iosResponse.successCount;
        results.ios.failed = iosResponse.failureCount;
      } catch (iosError) {
        console.error('APNs iOS error:', iosError);
        results.ios.failed = iosTokens.length;
      }
    }

    return NextResponse.json({
      success: true,
      results,
      totalSent: results.android.sent + results.ios.sent,
    });
  } catch (error) {
    console.error('Error sending push notification:', error);
    return NextResponse.json(
      { error: 'Failed to send push notification' },
      { status: 500 }
    );
  }
}
