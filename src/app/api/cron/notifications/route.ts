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

export async function POST(request: NextRequest) {
  try {
    const pendingNotifications = await sql`
      SELECT * FROM scheduled_notifications 
      WHERE sent = false AND scheduled_for <= NOW()
      ORDER BY scheduled_for ASC
      LIMIT 100
    `;

    if (pendingNotifications.length === 0) {
      return NextResponse.json({ success: true, processed: 0 });
    }

    const notificationGroups = new Map<string, typeof pendingNotifications>();

    for (const notification of pendingNotifications) {
      const key = `${notification.user_id}_${notification.type}`;
      if (!notificationGroups.has(key)) {
        notificationGroups.set(key, []);
      }
      notificationGroups.get(key)!.push(notification);
    }

    let processed = 0;

    for (const [userId, notifications] of notificationGroups) {
      const tokens = await sql`
        SELECT token, platform FROM device_tokens WHERE user_id = $1
      `;

      if (tokens.length === 0) continue;

      const androidTokens = tokens.filter((t) => t.platform === 'android').map((t) => t.token);
      const iosTokens = tokens.filter((t) => t.platform === 'ios').map((t) => t.token);

      for (const notification of notifications) {
        const payload = {
          notification: {
            title: notification.title,
            body: notification.body,
          },
          data: {
            type: notification.type,
            ...(notification.data || {}),
          },
        };

        try {
          if (androidTokens.length > 0) {
            await admin.messaging().sendEachForMulticast({
              tokens: androidTokens,
              ...payload,
            });
          }

          if (iosTokens.length > 0) {
            await admin.messaging().sendEachForMulticast({
              tokens: iosTokens,
              ...payload,
              apns: {
                payload: {
                  aps: {
                    alert: {
                      title: notification.title,
                      body: notification.body,
                    },
                    sound: 'default',
                  },
                },
              },
            });
          }

          await sql`
            UPDATE scheduled_notifications 
            SET sent = true, sent_at = NOW() 
            WHERE id = ${notification.id}
          `;
          processed++;
        } catch (error) {
          console.error(`Error sending notification ${notification.id}:`, error);
        }
      }
    }

    return NextResponse.json({ success: true, processed });
  } catch (error) {
    console.error('Error processing scheduled notifications:', error);
    return NextResponse.json(
      { error: 'Failed to process notifications' },
      { status: 500 }
    );
  }
}
