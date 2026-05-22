import * as admin from "firebase-admin";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { logger } from "firebase-functions";

admin.initializeApp();

type ReminderSettings = {
  enabled?: boolean;
  hour?: number;
  minute?: number;
  timezone?: string;
  lastSentDateKey?: string;
};

function getLocalParts(timeZone: string) {
  const now = new Date();
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const parts = Object.fromEntries(dtf.formatToParts(now).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

async function sendExpoPush(token: string, title: string, body: string, data: Record<string, unknown>) {
  const payload = {
    to: token,
    sound: "default",
    title,
    body,
    data,
    channelId: "default",
  };

  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Expo push failed: ${res.status} ${text}`);
  }
}

export const sendDailyExpenseReminders = onSchedule(
  {
    schedule: "every 5 minutes",
    timeZone: "UTC",
    region: "asia-south1",
    memory: "256MiB",
  },
  async () => {
    const db = admin.firestore();
    const usersSnap = await db.collection("users").get();
    const nowUtc = new Date().toISOString();
    let sentCount = 0;

    for (const userDoc of usersSnap.docs) {
      const userId = userDoc.id;
      const userData = userDoc.data() as { pushToken?: string };
      const pushToken = userData.pushToken;
      if (!pushToken || !pushToken.startsWith("ExponentPushToken[")) continue;

      const reminderRef = db.doc(`users/${userId}/settings/reminder`);
      const reminderSnap = await reminderRef.get();
      if (!reminderSnap.exists) continue;
      const reminder = reminderSnap.data() as ReminderSettings;
      if (reminder.enabled === false) continue;

      const hour = reminder.hour;
      const minute = reminder.minute;
      const tz = reminder.timezone || "UTC";
      if (hour == null || minute == null) continue;

      let local: ReturnType<typeof getLocalParts>;
      try {
        local = getLocalParts(tz);
      } catch {
        local = getLocalParts("UTC");
      }

      if (local.hour !== hour || local.minute !== minute) continue;

      const dateKey = `${local.year}-${String(local.month).padStart(2, "0")}-${String(local.day).padStart(2, "0")}`;
      if (reminder.lastSentDateKey === dateKey) continue;

      const notificationType = "daily_reminder";
      const title = "Time to log your expenses";
      const body = "Tap to quickly add today's spends.";
      const deepLink = "/(tabs)/index?openAdd=1";
      const notificationId = `daily_${dateKey}_${hour}_${minute}`;

      try {
        await sendExpoPush(pushToken, title, body, {
          notificationType,
          deepLink,
          openAdd: true,
          userId,
          generatedAt: nowUtc,
        });

        await db.doc(`users/${userId}/notifications/${notificationId}`).set(
          {
            title,
            body,
            notificationType,
            data: { deepLink, openAdd: true, generatedAt: nowUtc },
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );

        await reminderRef.set(
          {
            lastSentDateKey: dateKey,
            lastSentAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        sentCount += 1;
      } catch (e) {
        logger.error("Failed to send reminder", { userId, error: e });
      }
    }

    logger.info("Daily reminder run completed", { sentCount, processedUsers: usersSnap.size });
  }
);
