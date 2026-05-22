import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from "firebase/firestore";

import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { db } from "@/lib/firebase";
import {
  requestNotificationPermissions,
} from "@/utils/notifications";

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  read?: boolean;
  createdAt?: any;
  notificationType?: string;
}

function formatTime(hour: number, minute: number) {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function parseTimeInput(value: string) {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export default function NotificationsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [timeInput, setTimeInput] = useState("20:00");
  const [savingReminder, setSavingReminder] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, `users/${user.uid}/notifications`),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
    });
    return unsub;
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const settingsRef = doc(db, `users/${user.uid}/settings/reminder`);
    const unsub = onSnapshot(settingsRef, (snap) => {
      const data = snap.data() as any;
      if (data?.hour != null && data?.minute != null) {
        setTimeInput(formatTime(Number(data.hour), Number(data.minute)));
      }
    });
    return unsub;
  }, [user]);

  const unreadCount = useMemo(() => items.filter((x) => !x.read).length, [items]);

  const markAllRead = async () => {
    if (!user || unreadCount === 0) return;
    Haptics.selectionAsync();
    await Promise.all(
      items.filter((x) => !x.read).map((x) =>
        updateDoc(doc(db, `users/${user.uid}/notifications/${x.id}`), { read: true })
      )
    );
  };

  const saveReminder = async () => {
    if (!user) return;
    const parsed = parseTimeInput(timeInput);
    if (!parsed) {
      Alert.alert("Invalid time", "Please use 24-hour format HH:MM, for example 20:30");
      return;
    }

    setSavingReminder(true);
    try {
      const allowed = await requestNotificationPermissions();
      if (!allowed) {
        Alert.alert("Permission needed", "Allow notifications to enable daily reminders.");
        return;
      }

      await setDoc(
        doc(db, `users/${user.uid}/settings/reminder`),
        {
          enabled: true,
          hour: parsed.hour,
          minute: parsed.minute,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert("Reminder saved", `Daily reminder set for ${formatTime(parsed.hour, parsed.minute)}.`);
    } finally {
      setSavingReminder(false);
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 14,
      paddingHorizontal: 16,
      paddingBottom: 14,
      backgroundColor: colors.card,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    leftHead: { flexDirection: "row", alignItems: "center", gap: 10 },
    title: { fontSize: 20, fontFamily: "Inter_700Bold", fontWeight: "700" as const, color: colors.foreground },
    card: {
      marginHorizontal: 16,
      marginTop: 14,
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 14,
    },
    label: { fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_600SemiBold", letterSpacing: 0.4 },
    row: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
    input: {
      flex: 1,
      height: 44,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      color: colors.foreground,
      fontFamily: "Inter_500Medium",
      backgroundColor: colors.background,
    },
    saveBtn: {
      height: 44,
      borderRadius: 10,
      backgroundColor: colors.primary,
      paddingHorizontal: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    saveBtnText: { color: "#fff", fontFamily: "Inter_700Bold", fontWeight: "700" as const, fontSize: 13 },
    logHead: {
      marginHorizontal: 16,
      marginTop: 16,
      marginBottom: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    logTitle: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_600SemiBold", fontWeight: "600" as const },
    markText: { color: colors.primary, fontFamily: "Inter_600SemiBold", fontSize: 12 },
    item: {
      marginHorizontal: 16,
      marginBottom: 10,
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    itemUnread: { borderColor: colors.primary },
    itemTitle: { color: colors.foreground, fontFamily: "Inter_600SemiBold", fontSize: 14 },
    itemBody: { color: colors.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 13, marginTop: 4 },
    itemMeta: { color: colors.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 11, marginTop: 8 },
    empty: { padding: 28, alignItems: "center" },
    emptyText: { color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <View style={s.leftHead}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
            <Feather name="arrow-left" size={20} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={s.title}>Notifications</Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Feather name="bell" size={16} color={colors.primary} />
          <Text style={{ color: colors.foreground, fontFamily: "Inter_600SemiBold" }}>{unreadCount}</Text>
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.label}>DAILY EXPENSE REMINDER (HH:MM)</Text>
        <View style={s.row}>
          <TextInput
            style={s.input}
            value={timeInput}
            onChangeText={setTimeInput}
            placeholder="20:00"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
          />
          <TouchableOpacity style={s.saveBtn} onPress={saveReminder} disabled={savingReminder} activeOpacity={0.8}>
            <Text style={s.saveBtnText}>{savingReminder ? "Saving..." : "Save"}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={s.logHead}>
        <Text style={s.logTitle}>NOTIFICATION LOG</Text>
        <TouchableOpacity onPress={markAllRead} disabled={unreadCount === 0}>
          <Text style={[s.markText, unreadCount === 0 && { opacity: 0.4 }]}>Mark all read</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        ListEmptyComponent={
          <View style={s.empty}>
            <Text style={s.emptyText}>No notifications yet.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[s.item, !item.read && s.itemUnread]}>
            <Text style={s.itemTitle}>{item.title || "Notification"}</Text>
            <Text style={s.itemBody}>{item.body || ""}</Text>
            <Text style={s.itemMeta}>{item.notificationType || "general"}</Text>
          </View>
        )}
      />
    </View>
  );
}
