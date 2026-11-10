# Push Notifications Setup Guide

## Overview
This app uses Firebase Cloud Messaging (FCM) for Android and Apple Push Notification Service (APNs) for iOS to send event reminders and personalized recommendations.

## Prerequisites
- Firebase project created at https://console.firebase.google.com
- Apple Developer account with Push Notifications capability enabled

---

## Part 1: Firebase Setup (Android & iOS)

### Step 1: Create Firebase Project
1. Go to https://console.firebase.google.com
2. Click "Add project" and follow the setup wizard
3. Once created, add both Android and iOS apps

### Step 2: Download Configuration Files
- **Android**: Download `google-services.json` from Firebase console
- **iOS**: Download `GoogleService-Info.plist` from Firebase console

### Step 3: Get Firebase Service Account
1. In Firebase Console, go to Project Settings
2. Go to Service Accounts tab
3. Click "Generate new private key"
4. Save the JSON file securely

---

## Part 2: Android (FCM) Configuration

### Step 1: Add google-services.json
Place `google-services.json` in:
```
android/app/google-services.json
```

### Step 2: Update build.gradle
In `android/app/build.gradle`, add:
```gradle
apply plugin: 'com.google.gms.google-services'
```

### Step 3: Add Firebase Dependencies
Ensure `android/build.gradle` includes:
```gradle
classpath 'com.google.gms:google-services:4.4.0'
```

### Step 4: Add Notification Permission
In `android/app/src/main/AndroidManifest.xml`:
```xml
<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED"/>
<uses-permission android:name="android.permission.VIBRATE" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>
```

---

## Part 3: iOS (APNs) Configuration

### Step 1: Enable Push Notifications
1. Go to Apple Developer Portal (https://developer.apple.com)
2. Select your app's Capability
3. Enable "Push Notifications"
4. Create Push Notification SSL Certificate (Development & Production)

### Step 2: Download Certificates
1. For Development: Create Certificate Signing Request (CSR), upload to Apple, download `.cer` file
2. Convert to PEM:
   ```bash
   openssl x509 -in aps_development.cer -inform DER -outform PEM -out aps_development.pem
   openssl pkcs12 -in Certificates.p12 -out aps_development_key.pem -nodes
   ```

### Step 3: Configure Firebase APNs
1. In Firebase Console, go to Project Settings > Cloud Messaging
2. Upload APNs Authentication Key or certificate
3. Set App ID prefix and bundle ID

### Step 4: iOS Project Setup
In Xcode:
1. Open Runner.xcworkspace
2. Select your target > Signing & Capabilities
3. Add "Push Notifications" capability
4. Enable "Background Modes" > "Remote notifications"

---

## Part 4: Environment Variables

Add to your `.env` file:

```env
# Firebase (required for both Android and iOS)
FIREBASE_SERVICE_ACCOUNT_JSON='{"type":"service_account","project_id":"...", ...}'

# Optional: Override Firebase Project ID
FIREBASE_PROJECT_ID=your-project-id
```

---

## Part 5: Database Setup

Run the SQL in `src/lib/notifications-schema.sql`:

```sql
CREATE TABLE IF NOT EXISTS device_tokens (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  token TEXT NOT NULL,
  platform VARCHAR(20) NOT NULL CHECK (platform IN ('ios', 'android')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, token)
);

CREATE TABLE IF NOT EXISTS scheduled_notifications (
  id SERIAL PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  type VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  body TEXT NOT NULL,
  data JSONB DEFAULT '{}',
  scheduled_for TIMESTAMP WITH TIME ZONE NOT NULL,
  sent BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  sent_at TIMESTAMP WITH TIME ZONE
);
```

---

## Part 6: Cron Job Setup

Set up a scheduled job to run every minute to process scheduled notifications:

```bash
# Example cron entry (run every minute)
* * * * * curl -X POST https://your-domain.com/api/cron/notifications
```

---

## Usage in React

### Initialize Notifications
```tsx
import { usePushNotifications } from '@/hooks/usePushNotifications';

function App() {
  const { permission, requestPermission, register, deviceToken } = usePushNotifications();

  useEffect(() => {
    async function init() {
      const granted = await requestPermission();
      if (granted) {
        await register();
      }
    }
    init();
  }, []);

  // Save device token to backend
  useEffect(() => {
    if (deviceToken) {
      fetch('/api/notifications/register', {
        method: 'POST',
        body: JSON.stringify({
          userId: 'current-user-id',
          deviceToken,
          platform: Platform.OS === 'ios' ? 'ios' : 'android',
        }),
      });
    }
  }, [deviceToken]);

  return <YourApp />;
}
```

### Send Notification from Backend
```tsx
// API call to send notification
await fetch('/api/notifications/send', {
  method: 'POST',
  body: JSON.stringify({
    userId: 'target-user-id',
    type: 'event_reminder',
    title: 'Upcoming Event',
    body: 'Your meeting starts in 1 hour',
    data: { eventId: '123' },
  }),
});
```

### Schedule a Reminder
```sql
-- Insert scheduled notification
INSERT INTO scheduled_notifications (user_id, type, title, body, data, scheduled_for)
VALUES (
  'user-123',
  'event_reminder',
  'Meeting Reminder',
  'Your meeting starts in 1 hour',
  '{"eventId": "456"}',
  NOW() + INTERVAL '1 hour'
);
```
