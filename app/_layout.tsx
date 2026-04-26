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
import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ExpenseProvider } from "@/context/ExpenseContext";
import { setupNotifications, SMSAction } from "@/utils/notifications";
import * as Notifications from "expo-notifications";
import { collection, addDoc, doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import * as Device from "expo-device";

SplashScreen.preventAutoHideAsync();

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
    setupNotifications().catch((error) => {
      console.warn("Notification setup skipped:", error);
    });

    const registerPushToken = async () => {
      if (!Device.isDevice) return;
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== "granted") return;

      const projectId = process.env.EXPO_PUBLIC_EXPO_PROJECT_ID;
      if (!projectId) {
        console.warn("Push token registration skipped: EXPO_PUBLIC_EXPO_PROJECT_ID is not set.");
        return;
      }

      let token: string;
      try {
        token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
      } catch (error) {
        console.warn("Push token registration skipped:", error);
        return;
      }

      if (user && token) {
        try {
          await setDoc(doc(db, `users/${user.uid}`), {
            pushToken: token,
            lastActive: Date.now(),
          }, { merge: true });
        } catch (e) {
          console.warn("Failed to update user profile with push token:", e);
        }
      }
    };

    if (user) {
      registerPushToken().catch((error) => {
        console.warn("Push registration failed:", error);
      });
    }

    const subscription = Notifications.addNotificationResponseReceivedListener(async (response) => {
      const { actionIdentifier, notification } = response;
      const { smsId, amount, merchant } = notification.request.content.data;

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

    return () => subscription.remove();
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
