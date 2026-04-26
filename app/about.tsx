import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColors } from "@/hooks/useColors";

export default function AboutScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 16, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Feather name="x" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>About WhisperLedger</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.greeting, { color: colors.primary }]}>Hi, I'm Tanmay 👋</Text>
        
        <Text style={[styles.paragraph, { color: colors.foreground }]}>
          Before building this app, I struggled with keeping track of my daily expenses. I was forced to use a basic notes app, manually typing out every single date, and then writing down my spends, adding the amounts, and figuring out the categories entirely on my own.
        </Text>
        
        <Text style={[styles.paragraph, { color: colors.foreground }]}>
          This constant unstructured manual typing was incredibly tedious. I wanted a dedicated app where I could easily log expenses with just a few taps, assign them to proper categories, and instantly see a breakdown of my spending habits.
        </Text>
        
        <Text style={[styles.paragraph, { color: colors.foreground }]}>
          That's why I created <Text style={{ fontFamily: "Inter_700Bold", color: colors.primary }}>WhisperLedger</Text>. Its core purpose is to provide a clean, beautiful interface for you to log and categorize your daily expenses effortlessly, replacing the mess of a standard notes app.
        </Text>

        <View style={[styles.callout, { backgroundColor: colors.muted, borderColor: colors.border }]}>
          <Feather name="zap" size={20} color={colors.primary} style={{ marginBottom: 8 }} />
          <Text style={[styles.calloutText, { color: colors.foreground }]}>
            As an added bonus feature, WhisperLedger also includes an optional SMS Auto-Sync. If enabled, it securely reads the transactional "whispers" from your incoming bank SMS messages and logs them automatically.
          </Text>
        </View>

        <Text style={[styles.paragraph, { color: colors.foreground }]}>
          I built this to solve my own problem, and I hope it helps you take control of your finances effortlessly too!
        </Text>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.mutedForeground }]}>
            Made with ❤️ by Tanmay Agarwal
          </Text>
          <Text style={[styles.footerText, { color: colors.mutedForeground, marginTop: 4 }]}>
            Version 1.0.0
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  closeBtn: {
    padding: 4,
    marginLeft: -4,
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
  },
  content: {
    padding: 24,
  },
  greeting: {
    fontSize: 24,
    fontFamily: "Inter_700Bold",
    marginBottom: 20,
  },
  paragraph: {
    fontSize: 16,
    fontFamily: "Inter_400Regular",
    lineHeight: 24,
    marginBottom: 20,
  },
  callout: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    marginVertical: 12,
    marginBottom: 24,
  },
  calloutText: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    lineHeight: 22,
  },
  footer: {
    marginTop: 32,
    alignItems: "center",
  },
  footerText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
});
