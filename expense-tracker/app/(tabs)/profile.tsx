import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Switch,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";

import { useAuth } from "@/context/AuthContext";
import { useExpenses } from "@/context/ExpenseContext";
import { useColors } from "@/hooks/useColors";
import { fetchAndParseSMS, requestSmsPermission } from "@/utils/smsParser";

interface MenuItemProps {
  icon: string;
  label: string;
  sublabel?: string;
  onPress: () => void;
  danger?: boolean;
  rightText?: string;
  rightElement?: React.ReactNode;
}

function MenuItem({ icon, label, sublabel, onPress, danger, rightText, rightElement }: MenuItemProps) {
  const colors = useColors();
  return (
    <TouchableOpacity
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 14,
        paddingHorizontal: 16,
        gap: 14,
      }}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 11,
          backgroundColor: danger ? "#fee2e2" : colors.muted,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Feather name={icon as any} size={18} color={danger ? "#ef4444" : colors.mutedForeground} />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: 15,
            fontFamily: "Inter_500Medium",
            fontWeight: "500" as const,
            color: danger ? "#ef4444" : colors.foreground,
          }}
        >
          {label}
        </Text>
        {!!sublabel && (
          <Text style={{ fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginTop: 1 }}>
            {sublabel}
          </Text>
        )}
      </View>
      {rightElement ? (
        rightElement
      ) : rightText ? (
        <Text style={{ fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular" }}>
          {rightText}
        </Text>
      ) : (
        <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
      )}
    </TouchableOpacity>
  );
}

function Divider() {
  const colors = useColors();
  return <View style={{ height: 1, backgroundColor: colors.border, marginHorizontal: 16 }} />;
}

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout, updateProfile } = useAuth();
  const { expenses, getTotalForMonth, addMultipleExpenses } = useExpenses();

  const [editingName, setEditingName] = useState(false);
  const [nameVal, setNameVal] = useState(user?.name || "");
  const [editingBio, setEditingBio] = useState(false);
  const [bioVal, setBioVal] = useState(user?.bio || "");
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(false);

  React.useEffect(() => {
    AsyncStorage.getItem("@auto_sync_enabled").then(val => {
      setAutoSyncEnabled(val === "true");
    });
  }, []);

  const now = new Date();
  const monthTotal = getTotalForMonth(now.getFullYear(), now.getMonth() + 1);
  const totalAll = expenses.reduce((s, e) => s + e.amount, 0);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const MAX_PROFILE_PHOTO_MB = 5;
  const MAX_PROFILE_PHOTO_BYTES = MAX_PROFILE_PHOTO_MB * 1024 * 1024;

  const pickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Allow access to your photos to set a profile picture.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const pickedImage = result.assets[0];
      if (pickedImage.fileSize && pickedImage.fileSize > MAX_PROFILE_PHOTO_BYTES) {
        Alert.alert(
          "Image too large",
          `Please choose a photo under ${MAX_PROFILE_PHOTO_MB} MB for faster loading. Recommended: square image, at least 512 x 512 pixels.`
        );
        return;
      }
      await updateProfile({ avatarUri: pickedImage.uri });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: () => {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          logout();
        },
      },
    ]);
  };

  const saveName = async () => {
    await updateProfile({ name: nameVal.trim() || user?.name || "" });
    setEditingName(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleToggleAutoSync = async (newValue: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!newValue) {
      setAutoSyncEnabled(false);
      await AsyncStorage.setItem("@auto_sync_enabled", "false");
      return;
    }

    Alert.alert(
      "SMS Access Consent",
      "To automatically log your spends, we need permission to read your incoming SMS messages to detect bank and UPI transactions.\n\nYour data is completely private. Messages are processed entirely on your device and are never sent to any server.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "I Understand", onPress: () => proceedWithSmsSync() }
      ]
    );
  };

  const proceedWithSmsSync = async () => {
    try {
      const granted = await requestSmsPermission();
      if (!granted) {
        Alert.alert(
          "SMS Sync Unavailable",
          "Auto-Sync needs native Android SMS access. Please use an Android development/production build and grant SMS permission."
        );
        return;
      }

      setAutoSyncEnabled(true);
      await AsyncStorage.setItem("@auto_sync_enabled", "true");

      const lastSyncStr = await AsyncStorage.getItem("@last_sms_sync_time");
      let minDateMs = Date.now() - 30 * 24 * 60 * 60 * 1000; // default to 30 days ago
      if (lastSyncStr) {
        minDateMs = parseInt(lastSyncStr, 10);
      }

      const parsedExpenses = await fetchAndParseSMS(minDateMs);

      if (parsedExpenses.length === 0) {
        Alert.alert("Auto-Sync Enabled", "Your SMS will now be synced securely in the background.");
        return;
      }

      Alert.alert(
        "Auto-Sync Enabled", 
        `We found ${parsedExpenses.length} past transactions. Add them to your expenses?`, 
        [
          { text: "Skip", style: "cancel", onPress: () => AsyncStorage.setItem("@last_sms_sync_time", Date.now().toString()) },
          {
            text: "Add All",
            style: "default",
            onPress: async () => {
               await addMultipleExpenses(parsedExpenses);
               await AsyncStorage.setItem("@last_sms_sync_time", Date.now().toString());
               Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          }
        ]
      );
    } catch (err: any) {
      Alert.alert("SMS Sync Error", err.message);
      setAutoSyncEnabled(false);
      await AsyncStorage.setItem("@auto_sync_enabled", "false");
    }
  };

  const saveBio = async () => {
    await updateProfile({ bio: bioVal.trim() });
    setEditingBio(false);
  };

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    headerGrad: { paddingTop: topPad + 16, paddingBottom: 32, paddingHorizontal: 20 },
    headerTitle: {
      fontSize: 24,
      fontWeight: "700" as const,
      fontFamily: "Inter_700Bold",
      color: "#fff",
      marginBottom: 24,
    },
    avatarRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    avatarWrap: {
      position: "relative",
    },
    avatar: {
      width: 76,
      height: 76,
      borderRadius: 24,
      backgroundColor: "rgba(255,255,255,0.2)",
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    avatarImage: {
      width: 76,
      height: 76,
      borderRadius: 24,
    },
    cameraBtn: {
      position: "absolute",
      bottom: -4,
      right: -4,
      width: 26,
      height: 26,
      borderRadius: 8,
      backgroundColor: "#fff",
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 4,
      elevation: 3,
    },
    nameWrap: { flex: 1 },
    nameInput: {
      fontSize: 22,
      fontWeight: "700" as const,
      fontFamily: "Inter_700Bold",
      color: "#fff",
      borderBottomWidth: 1.5,
      borderBottomColor: "rgba(255,255,255,0.5)",
      paddingBottom: 4,
    },
    nameText: {
      fontSize: 22,
      fontWeight: "700" as const,
      fontFamily: "Inter_700Bold",
      color: "#fff",
    },
    usernameText: {
      fontSize: 13,
      color: "rgba(255,255,255,0.7)",
      fontFamily: "Inter_400Regular",
      marginTop: 4,
    },
    avatarHintText: {
      fontSize: 11,
      color: "rgba(255,255,255,0.72)",
      fontFamily: "Inter_400Regular",
      marginTop: 6,
    },
    editNameBtn: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: "rgba(255,255,255,0.15)",
      alignItems: "center",
      justifyContent: "center",
    },
    statsRow: {
      flexDirection: "row",
      marginHorizontal: 16,
      marginTop: -20,
      gap: 10,
    },
    statCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 14,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 3,
    },
    statLabel: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
      fontWeight: "500" as const,
      textAlign: "center",
    },
    statValue: {
      fontSize: 20,
      fontWeight: "700" as const,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginTop: 4,
      textAlign: "center",
    },
    section: {
      backgroundColor: colors.card,
      borderRadius: 16,
      marginHorizontal: 16,
      marginTop: 16,
      overflow: "hidden",
    },
    sectionLabel: {
      fontSize: 11,
      fontWeight: "600" as const,
      fontFamily: "Inter_600SemiBold",
      color: colors.mutedForeground,
      letterSpacing: 0.8,
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 8,
    },
    bioRow: {
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    bioInput: {
      fontSize: 14,
      color: colors.foreground,
      fontFamily: "Inter_400Regular",
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 10,
      minHeight: 60,
    },
    bioText: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      fontStyle: "italic",
    },
    scrollContent: {
      paddingBottom: Platform.OS === "web" ? 34 + 84 : insets.bottom + 84,
    },
  });

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={["#4f46e5", "#7c3aed"]} style={styles.headerGrad}>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={styles.avatarRow}>
            <TouchableOpacity style={styles.avatarWrap} onPress={pickAvatar} activeOpacity={0.8}>
              <View style={styles.avatar}>
                {user?.avatarUri ? (
                  <Image source={{ uri: user.avatarUri }} style={styles.avatarImage} />
                ) : (
                  <Feather name="user" size={32} color="rgba(255,255,255,0.8)" />
                )}
              </View>
              <View style={styles.cameraBtn}>
                <Feather name="camera" size={13} color="#4f46e5" />
              </View>
            </TouchableOpacity>

            <View style={styles.nameWrap}>
              {editingName ? (
                <TextInput
                  style={styles.nameInput}
                  value={nameVal}
                  onChangeText={setNameVal}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={saveName}
                  onBlur={saveName}
                  placeholderTextColor="rgba(255,255,255,0.5)"
                />
              ) : (
                <Text style={styles.nameText}>{user?.name}</Text>
              )}
              <Text style={styles.usernameText}>@{user?.username}</Text>
              <Text style={styles.avatarHintText}>
                Profile photo: square image, minimum 512 x 512, max {MAX_PROFILE_PHOTO_MB} MB
              </Text>
            </View>

            <TouchableOpacity
              style={styles.editNameBtn}
              onPress={() => { setNameVal(user?.name || ""); setEditingName((v) => !v); }}
            >
              <Feather name={editingName ? "check" : "edit-2"} size={14} color="#fff" />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>THIS MONTH</Text>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>₹{monthTotal.toLocaleString("en-IN")}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>ALL TIME</Text>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>₹{totalAll.toLocaleString("en-IN")}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>ENTRIES</Text>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{expenses.length}</Text>
          </View>
        </View>

        {/* Bio */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ABOUT ME</Text>
          <View style={styles.bioRow}>
            {editingBio ? (
              <TextInput
                style={styles.bioInput}
                value={bioVal}
                onChangeText={setBioVal}
                multiline
                autoFocus
                placeholder="Write something about yourself..."
                placeholderTextColor={colors.mutedForeground}
                returnKeyType="done"
                onBlur={saveBio}
              />
            ) : (
              <TouchableOpacity onPress={() => { setBioVal(user?.bio || ""); setEditingBio(true); }}>
                <Text style={[styles.bioText, !user?.bio && { color: colors.mutedForeground }]}>
                  {user?.bio || "Tap to add a bio..."}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Automated Tracking */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>AUTOMATED TRACKING</Text>
          <MenuItem
            icon="message-square"
            label="Auto-Sync SMS Expenses"
            sublabel="Read GPay/UPI messages"
            onPress={() => handleToggleAutoSync(!autoSyncEnabled)}
            rightElement={
              <Switch
                value={autoSyncEnabled}
                onValueChange={handleToggleAutoSync}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            }
          />
        </View>

        {/* Account */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ACCOUNT</Text>
          <MenuItem
            icon="mail"
            label="Email"
            sublabel={user?.email || "Not set"}
            onPress={() => {}}
            rightText=""
          />
          <Divider />
          <MenuItem
            icon="at-sign"
            label="Username"
            sublabel={`@${user?.username}`}
            onPress={() => {}}
            rightText=""
          />
        </View>

        {/* Support */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SUPPORT</Text>
          <MenuItem
            icon="help-circle"
            label="Help & FAQ"
            sublabel="Common questions"
            onPress={() => router.push("/faq")}
          />
          <MenuItem
            icon="info"
            label="About WhisperLedger"
            sublabel="Version 1.0.0"
            onPress={() => router.push("/about")}
          />
          <Divider />
          <MenuItem
            icon="shield"
            label="Privacy"
            sublabel="Your data stays on your device"
            onPress={() =>
              Alert.alert("Privacy", "All your expense data is stored locally on your device. Nothing is sent to any server.")
            }
          />
        </View>

        {/* Danger */}
        <View style={styles.section}>
          <MenuItem icon="log-out" label="Sign Out" onPress={handleLogout} danger />
        </View>
      </ScrollView>
    </View>
  );
}
