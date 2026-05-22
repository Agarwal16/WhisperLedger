import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { loginWithGoogle, isLoading } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async () => {
    setError("");
    if (!username.trim() || !password.trim()) {
      setError("Please fill in all fields");
      return;
    }
    setLoading(true);
    const result = await login(username.trim(), password);
    setLoading(false);
    if (result.success) {
      router.replace("/(tabs)");
    } else {
      setError(result.error || "Login failed");
    }
  };

  const styles = StyleSheet.create({
    container: { flex: 1 },
    gradient: { flex: 1 },
    scroll: { flexGrow: 1, justifyContent: "center" },
    inner: {
      paddingHorizontal: 28,
      paddingTop: insets.top + 40,
      paddingBottom: insets.bottom + 40,
    },
    logoWrap: {
      width: 72,
      height: 72,
      borderRadius: 22,
      backgroundColor: "rgba(255,255,255,0.15)",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 28,
    },
    heading: {
      fontSize: 32,
      fontWeight: "700" as const,
      fontFamily: "Inter_700Bold",
      color: "#fff",
      marginBottom: 6,
    },
    subheading: {
      fontSize: 15,
      color: "rgba(255,255,255,0.7)",
      fontFamily: "Inter_400Regular",
      marginBottom: 40,
    },
    card: {
      backgroundColor: "#fff",
      borderRadius: 24,
      padding: 24,
    },
    label: {
      fontSize: 12,
      fontWeight: "600" as const,
      fontFamily: "Inter_600SemiBold",
      color: "#64748b",
      letterSpacing: 0.6,
      marginBottom: 8,
      marginTop: 16,
    },
    inputWrap: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#f8fafc",
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: "#e2e8f0",
      paddingHorizontal: 14,
    },
    input: {
      flex: 1,
      paddingVertical: 14,
      fontSize: 15,
      color: "#0f172a",
      fontFamily: "Inter_400Regular",
    },
    eyeBtn: { padding: 4 },
    errorBox: {
      backgroundColor: "#fee2e2",
      borderRadius: 10,
      padding: 12,
      marginTop: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    errorText: {
      color: "#dc2626",
      fontSize: 13,
      fontFamily: "Inter_500Medium",
      flex: 1,
    },
    loginBtn: {
      backgroundColor: "#4f46e5",
      borderRadius: 14,
      paddingVertical: 16,
      alignItems: "center",
      marginTop: 24,
    },
    loginBtnText: {
      color: "#fff",
      fontSize: 16,
      fontWeight: "700" as const,
      fontFamily: "Inter_700Bold",
    },
    divider: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 20,
      gap: 12,
    },
    dividerLine: { flex: 1, height: 1, backgroundColor: "#e2e8f0" },
    dividerText: {
      fontSize: 13,
      color: "#94a3b8",
      fontFamily: "Inter_400Regular",
    },
    registerRow: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 4,
    },
    registerText: {
      fontSize: 14,
      color: "#64748b",
      fontFamily: "Inter_400Regular",
    },
    registerLink: {
      fontSize: 14,
      color: "#4f46e5",
      fontFamily: "Inter_600SemiBold",
      fontWeight: "600" as const,
    },
  });

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#4f46e5", "#7c3aed"]} style={styles.gradient}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.inner}>
              <View style={styles.logoWrap}>
                <Feather name="credit-card" size={32} color="#fff" />
              </View>
              <Text style={styles.heading}>Welcome back</Text>
              <Text style={styles.subheading}>Track your spending with clarity</Text>

              <View style={styles.card}>
                <Text style={[styles.label, { marginTop: 0 }]}>USERNAME</Text>
                <View style={styles.inputWrap}>
                  <Feather name="user" size={16} color="#94a3b8" style={{ marginRight: 8 }} />
                  <TextInput
                    style={styles.input}
                    value={username}
                    onChangeText={setUsername}
                    placeholder="Enter your username"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                  />
                </View>

                <Text style={styles.label}>PASSWORD</Text>
                <View style={styles.inputWrap}>
                  <Feather name="lock" size={16} color="#94a3b8" style={{ marginRight: 8 }} />
                  <TextInput
                    style={styles.input}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Enter your password"
                    placeholderTextColor="#94a3b8"
                    secureTextEntry={!showPwd}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                  />
                  <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPwd((p) => !p)}>
                    <Feather name={showPwd ? "eye-off" : "eye"} size={16} color="#94a3b8" />
                  </TouchableOpacity>
                </View>

                {!!error && (
                  <View style={styles.errorBox}>
                    <Feather name="alert-circle" size={14} color="#dc2626" />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.loginBtn, { opacity: loading ? 0.7 : 1 }]}
                  onPress={handleLogin}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  {loading ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.loginBtnText}>Sign In</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.loginBtn, { backgroundColor: "#fff", borderWidth: 1, borderColor: "#e2e8f0", marginTop: 12 }]}
                  onPress={async () => {
                    setLoading(true);
                    const res = await loginWithGoogle();
                    setLoading(false);
                    if (!res.success) setError(res.error || "Google login failed");
                  }}
                  disabled={loading}
                >
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Feather name="log-in" size={18} color="#4f46e5" style={{ marginRight: 10 }} />
                    <Text style={[styles.loginBtnText, { color: "#4f46e5" }]}>Sign in with Google</Text>
                  </View>
                </TouchableOpacity>

                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>or</Text>
                  <View style={styles.dividerLine} />
                </View>

                <View style={styles.registerRow}>
                  <Text style={styles.registerText}>Don't have an account?</Text>
                  <TouchableOpacity onPress={() => router.push("/register")}>
                    <Text style={styles.registerLink}>Create one</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
    </View>
  );
}
