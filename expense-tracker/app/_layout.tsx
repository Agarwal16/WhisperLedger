import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Feather } from "@expo/vector-icons";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import Constants from "expo-constants";
import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ExpenseProvider } from "@/context/ExpenseContext";
import { logUserNotification, setupNotifications, SMSAction } from "@/utils/notifications";
import * as Notifications from "expo-notifications";
import { collection, addDoc, doc, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import * as Device from "expo-device";

SplashScreen.preventAutoHideAsync();
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const queryClient = new QueryClient();

function RootLayoutNav() {
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/login");
    }
  }, [user, isLoading]);

  useEffect(() => {
    setupNotifications();

    const registerPushToken = async () => {
      if (!Device.isDevice) return;
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== "granted") return;

      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ||
        Constants?.easConfig?.projectId;
      const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;

      if (user && token) {
        await updateDoc(doc(db, `users/${user.uid}`), {
          pushToken: token,
          lastActive: Date.now(),
        });
      }
    };

    if (user) registerPushToken();

    const receivedSub = Notifications.addNotificationReceivedListener(async (notification) => {
      if (!user) return;
      const data = (notification.request.content.data || {}) as Record<string, any>;
      await logUserNotification({
        userId: user.uid,
        notificationId: notification.request.identifier,
        title: notification.request.content.title || "Notification",
        body: notification.request.content.body || "",
        notificationType: (data.notificationType as string) || "general",
        data,
      });
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener(async (response) => {
      const { actionIdentifier, notification } = response;
      const data = (notification.request.content.data || {}) as Record<string, any>;
      const { smsId, amount, merchant, deepLink } = data;

      if (user) {
        await logUserNotification({
          userId: user.uid,
          notificationId: notification.request.identifier,
          title: notification.request.content.title || "Notification",
          body: notification.request.content.body || "",
          notificationType: (data.notificationType as string) || "general",
          data,
          read: true,
        });
      }

      if (typeof deepLink === "string" && deepLink.length > 0) {
        router.push(deepLink as any);
      }

      if (actionIdentifier === SMSAction.APPROVE && user) {
        try {
          const date = new Date().toISOString().split("T")[0];
          await addDoc(collection(db, `users/${user.uid}/expenses`), {
            amount,
            note: `Auto-synced from SMS: ${merchant}`,
            categoryId: "other", // Default
            paymentMode: "upi",
            date,
            smsId,
            createdAt: Date.now(),
          });
          console.log("Expense approved and added to Firestore");
        } catch (e) {
          console.error("Failed to add approved expense:", e);
        }
      }
    });

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, [user]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#f8fafc" }}>
        <ActivityIndicator color="#4f46e5" size="large" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" options={{ headerShown: false, animation: "fade" }} />
      <Stack.Screen name="register" options={{ headerShown: false, animation: "slide_from_right" }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="notifications" options={{ headerShown: false, presentation: "card" }} />
      <Stack.Screen name="about" options={{ presentation: "modal", headerShown: false }} />
      <Stack.Screen name="faq" options={{ presentation: "modal", headerShown: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    ...Feather.font,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ExpenseProvider>
              <GestureHandlerRootView style={{ flex: 1 }}>
                <RootLayoutNav />
              </GestureHandlerRootView>
            </ExpenseProvider>
          </AuthProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
