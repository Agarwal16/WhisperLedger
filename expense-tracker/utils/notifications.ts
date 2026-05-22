import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { collection, doc, serverTimestamp, setDoc } from "firebase/firestore";

import { db } from "@/lib/firebase";

export const SMS_APPROVAL_CATEGORY = "sms_approval";
export const DAILY_REMINDER_TYPE = "daily_reminder";
export const SMS_APPROVAL_TYPE = "sms_approval";
const DAILY_REMINDER_NOTIFICATION_ID_KEY = "@daily_reminder_notification_id";

export enum SMSAction {
  APPROVE = "approve",
  DISCARD = "discard",
}

export async function setupNotifications() {
  await Notifications.setNotificationCategoryAsync(SMS_APPROVAL_CATEGORY, [
    {
      identifier: SMSAction.APPROVE,
      buttonTitle: "Approve",
      options: { opensAppToForeground: false },
    },
    {
      identifier: SMSAction.DISCARD,
      buttonTitle: "Discard",
      options: { opensAppToForeground: false, isDestructive: true },
    },
  ]);

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#4f46e5",
    });
  }
}

export async function requestNotificationPermissions() {
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  return finalStatus === "granted";
}

export async function scheduleSMSApprovalNotification(amount: number, merchant: string, smsId: string) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "New Transaction Detected",
      body: `Spent Rs ${amount} at ${merchant}. Approve?`,
      categoryIdentifier: SMS_APPROVAL_CATEGORY,
      data: { smsId, amount, merchant, notificationType: SMS_APPROVAL_TYPE },
    },
    trigger: null,
  });
}

export async function scheduleDailyExpenseReminder(hour: number, minute: number) {
  const existingId = await AsyncStorage.getItem(DAILY_REMINDER_NOTIFICATION_ID_KEY);
  if (existingId) {
    await Notifications.cancelScheduledNotificationAsync(existingId).catch(() => null);
  }

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Time to log your expenses",
      body: "Tap to quickly add today's spends.",
      data: {
        notificationType: DAILY_REMINDER_TYPE,
        deepLink: "/(tabs)/index?openAdd=1",
        openAdd: true,
      },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });

  await AsyncStorage.setItem(DAILY_REMINDER_NOTIFICATION_ID_KEY, id);
  return id;
}

export async function logUserNotification(params: {
  userId: string;
  notificationId: string;
  title: string;
  body: string;
  notificationType: string;
  data?: Record<string, any>;
  read?: boolean;
}) {
  const ref = doc(collection(db, `users/${params.userId}/notifications`), params.notificationId);
  await setDoc(
    ref,
    {
      title: params.title,
      body: params.body,
      notificationType: params.notificationType,
      data: params.data || {},
      read: params.read ?? false,
      createdAt: serverTimestamp(),
    },
    { merge: true }
  );
}
