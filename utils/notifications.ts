import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Define the notification category for SMS approval
export const SMS_APPROVAL_CATEGORY = "sms_approval";

export enum SMSAction {
  APPROVE = "approve",
  DISCARD = "discard",
}

export async function setupNotifications() {
  // Set up categories
  await Notifications.setNotificationCategoryAsync(SMS_APPROVAL_CATEGORY, [
    {
      identifier: SMSAction.APPROVE,
      buttonTitle: "✅ Approve",
      options: { opensAppToForeground: false },
    },
    {
      identifier: SMSAction.DISCARD,
      buttonTitle: "❌ Discard",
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
      title: "New Transaction Detected 💸",
      body: `Spent ₹${amount} at ${merchant}. Approve?`,
      categoryIdentifier: SMS_APPROVAL_CATEGORY,
      data: { smsId, amount, merchant },
    },
    trigger: null, // show immediately
  });
}
