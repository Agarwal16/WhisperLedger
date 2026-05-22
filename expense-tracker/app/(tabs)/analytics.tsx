import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CATEGORIES, CategoryId, useExpenses } from "@/context/ExpenseContext";
import { useColors } from "@/hooks/useColors";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function getLast6Months(year: number, month: number) {
  const months: { year: number; month: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    let m = month - i;
    let y = year;
    if (m <= 0) { m += 12; y -= 1; }
    months.push({ year: y, month: m });
  }
  return months;
}

function getPrevMonth(year: number, month: number) {
  if (month === 1) return { year: year - 1, month: 12 };
  return { year, month: month - 1 };
}

function formatDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-");
  return `${d} ${MONTH_NAMES[parseInt(m, 10) - 1].substring(0, 3)} ${y}`;
}

export default function AnalyticsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { getCategoryTotalsForMonth, getTotalForMonth, getExpensesForMonth } = useExpenses();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [drillCategory, setDrillCategory] = useState<CategoryId | null>(null);
  const [drillPaymentMode, setDrillPaymentMode] = useState<string | null>(null);

  const totals = getCategoryTotalsForMonth(year, month);
  const totalSpend = getTotalForMonth(year, month);
  const expensesThisMonth = getExpensesForMonth(year, month);

  const prev = getPrevMonth(year, month);
  const prevTotalSpend = getTotalForMonth(prev.year, prev.month);

  const last6 = getLast6Months(year, month);
  const barMax = Math.max(...last6.map((m) => getTotalForMonth(m.year, m.month)), 1);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const prevMonthNav = () => {
    Haptics.selectionAsync();
    if (month === 1) { setMonth(12); setYear((y) => y - 1); }
    else setMonth((m) => m - 1);
  };
  const nextMonthNav = () => {
    Haptics.selectionAsync();
    if (month === 12) { setMonth(1); setYear((y) => y + 1); }
    else setMonth((m) => m + 1);
  };

  const topCategory = CATEGORIES.find(
    (c) => totals[c.id] === Math.max(...CATEGORIES.map((x) => totals[x.id] || 0))
  );

  const trackedDaysCount = new Set(expensesThisMonth.map((e) => e.date)).size;
  const avgPerDay = trackedDaysCount > 0 ? totalSpend / trackedDaysCount : 0;
  const daysInSelectedMonth = new Date(year, month, 0).getDate();
  const noSpendDays = Math.max(daysInSelectedMonth - trackedDaysCount, 0);

  const monthChangePct =
    prevTotalSpend > 0 ? ((totalSpend - prevTotalSpend) / prevTotalSpend) * 100 : 0;
  const monthChangeLabel =
    prevTotalSpend <= 0
      ? "No previous data"
      : `${monthChangePct >= 0 ? "+" : ""}${Math.round(monthChangePct)}% vs last month`;

  const byDate: Record<string, number> = {};
  for (const e of expensesThisMonth) byDate[e.date] = (byDate[e.date] || 0) + e.amount;
  const peakDayEntry = Object.entries(byDate).sort((a, b) => b[1] - a[1])[0];
  const peakDayDate = peakDayEntry?.[0] || null;
  const peakDayAmount = peakDayEntry?.[1] || 0;

  const firstHalfSpend = expensesThisMonth
    .filter((e) => parseInt(e.date.split("-")[2], 10) <= 15)
    .reduce((sum, e) => sum + e.amount, 0);
  const secondHalfSpend = totalSpend - firstHalfSpend;

  const paymentModeOrder = ["upi", "card", "cash", "netbanking", "none"] as const;
  const paymentModeTotals: { key: string; label: string; amount: number }[] = paymentModeOrder.map((mode) => {
    const amount = expensesThisMonth
      .filter((e) => (e.paymentMode || "none") === mode)
      .reduce((sum, e) => sum + e.amount, 0);
    return { key: mode, label: mode === "netbanking" ? "Bank" : mode.toUpperCase(), amount };
  });

  const sortedCats = [...CATEGORIES].sort((a, b) => (totals[b.id] || 0) - (totals[a.id] || 0));

  const drillCat = drillCategory ? CATEGORIES.find((c) => c.id === drillCategory) : null;
  const drillExpenses = drillCategory
    ? expensesThisMonth.filter((e) => e.categoryId === drillCategory).sort((a, b) => b.date.localeCompare(a.date))
    : [];
  const drillPaymentExpenses = drillPaymentMode
    ? expensesThisMonth
        .filter((e) => (e.paymentMode || "none") === drillPaymentMode)
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 16,
      paddingHorizontal: 20,
      paddingBottom: 16,
      backgroundColor: colors.card,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    headerTitle: { fontSize: 24, fontWeight: "700", fontFamily: "Inter_700Bold", color: colors.foreground },
    monthNav: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      marginHorizontal: 16, marginTop: 16, marginBottom: 12,
    },
    navBtn: {
      width: 36, height: 36, borderRadius: 10,
      backgroundColor: colors.muted, alignItems: "center", justifyContent: "center",
    },
    monthLabel: { fontSize: 18, fontWeight: "700", fontFamily: "Inter_700Bold", color: colors.foreground },
    statsRow: { flexDirection: "row", marginHorizontal: 16, gap: 10, marginBottom: 14 },
    statCard: { flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 14 },
    statLabel: { fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_500Medium", letterSpacing: 0.4 },
    statValue: { fontSize: 20, fontWeight: "700", fontFamily: "Inter_700Bold", color: colors.foreground, marginTop: 4 },
    statSub: { fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginTop: 2 },
    statSubPositive: { fontSize: 11, color: "#16a34a", fontFamily: "Inter_500Medium", marginTop: 2 },
    statSubNegative: { fontSize: 11, color: "#dc2626", fontFamily: "Inter_500Medium", marginTop: 2 },
    card: { backgroundColor: colors.card, borderRadius: 16, marginHorizontal: 16, padding: 16, marginBottom: 14 },
    cardTitle: { fontSize: 14, fontWeight: "600", fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 14 },
    insightRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 10, gap: 10 },
    insightBox: { flex: 1, backgroundColor: colors.muted, borderRadius: 12, padding: 12 },
    insightLabel: { fontSize: 10, color: colors.mutedForeground, fontFamily: "Inter_500Medium", letterSpacing: 0.3 },
    insightValue: { fontSize: 14, fontFamily: "Inter_700Bold", fontWeight: "700", color: colors.foreground, marginTop: 4 },
    payRow: { marginBottom: 12 },
    payTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
    payLabel: { fontSize: 12, color: colors.foreground, fontFamily: "Inter_500Medium" },
    payAmt: { fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_500Medium" },
    payTrack: { height: 7, borderRadius: 4, backgroundColor: colors.muted, overflow: "hidden" },
    payFill: { height: "100%", borderRadius: 4, backgroundColor: colors.primary },
    trendBars: { flexDirection: "row", alignItems: "flex-end", gap: 6, height: 80 },
    trendBarCol: { flex: 1, alignItems: "center", gap: 4 },
    trendBar: { width: "100%", borderRadius: 4 },
    trendLabel: { fontSize: 10, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    catRow: {
      flexDirection: "row", alignItems: "center", paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
    },
    catIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", marginRight: 12 },
    catLabel: { flex: 1, fontSize: 14, fontWeight: "500", fontFamily: "Inter_500Medium", color: colors.foreground },
    catAmt: { fontSize: 14, fontWeight: "700", fontFamily: "Inter_700Bold", color: colors.foreground, marginRight: 8 },
    catPct: { fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_400Regular", width: 34, textAlign: "right" },
    barBg: { height: 4, borderRadius: 2, backgroundColor: colors.muted, marginTop: 4, marginLeft: 48 },
    scrollContent: { paddingBottom: Platform.OS === "web" ? 34 + 84 : insets.bottom + 84 },
    modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
    modalSheet: {
      backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
      maxHeight: "80%",
      paddingBottom: insets.bottom + 16,
    },
    modalHandle: {
      width: 40, height: 4, backgroundColor: colors.border, borderRadius: 2,
      alignSelf: "center", marginTop: 12, marginBottom: 4,
    },
    modalHeader: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 20, paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
    },
    modalTitle: { fontSize: 18, fontWeight: "700", fontFamily: "Inter_700Bold", color: colors.foreground },
    modalSubtitle: { fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginTop: 2 },
    expRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 20, paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
    },
    expNote: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground },
    expDate: { fontSize: 12, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginTop: 2 },
    expAmt: { fontSize: 16, fontWeight: "700", fontFamily: "Inter_700Bold", color: colors.foreground },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.headerTitle}>Analytics</Text>
      </View>

      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={s.monthNav}>
          <TouchableOpacity style={s.navBtn} onPress={prevMonthNav} activeOpacity={0.7}>
            <Feather name="chevron-left" size={20} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={s.monthLabel}>{MONTH_NAMES[month - 1]} {year}</Text>
          <TouchableOpacity style={s.navBtn} onPress={nextMonthNav} activeOpacity={0.7}>
            <Feather name="chevron-right" size={20} color={colors.foreground} />
          </TouchableOpacity>
        </View>

        <View style={s.statsRow}>
          <View style={s.statCard}>
            <Text style={s.statLabel}>TOTAL SPENT</Text>
            <Text style={s.statValue}>₹{totalSpend.toLocaleString("en-IN")}</Text>
            <Text style={s.statSub}>{expensesThisMonth.length} transactions</Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statLabel}>AVG / ACTIVE DAY</Text>
            <Text style={s.statValue}>₹{Math.round(avgPerDay).toLocaleString("en-IN")}</Text>
            <Text style={s.statSub}>{trackedDaysCount} days tracked</Text>
          </View>
        </View>

        <View style={s.statsRow}>
          <View style={s.statCard}>
            <Text style={s.statLabel}>VS LAST MONTH</Text>
            <Text style={s.statValue}>₹{prevTotalSpend.toLocaleString("en-IN")}</Text>
            <Text
              style={
                prevTotalSpend <= 0
                  ? s.statSub
                  : monthChangePct >= 0
                    ? s.statSubNegative
                    : s.statSubPositive
              }
            >
              {monthChangeLabel}
            </Text>
          </View>
          <View style={s.statCard}>
            <Text style={s.statLabel}>NO-SPEND DAYS</Text>
            <Text style={s.statValue}>{noSpendDays}</Text>
            <Text style={s.statSub}>Out of {daysInSelectedMonth} days</Text>
          </View>
        </View>

        {totalSpend > 0 && topCategory && (
          <View style={[s.statsRow, { marginBottom: 14 }]}>
            <TouchableOpacity
              style={[s.statCard, { flexDirection: "row", alignItems: "center", gap: 12 }]}
              activeOpacity={0.75}
              onPress={() => { Haptics.selectionAsync(); setDrillCategory(topCategory.id); }}
            >
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: topCategory.lightColor, alignItems: "center", justifyContent: "center" }}>
                <Feather name={topCategory.icon as any} size={20} color={topCategory.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.statLabel}>TOP CATEGORY</Text>
                <Text style={[s.statValue, { fontSize: 16 }]}>{topCategory.label}</Text>
                <Text style={s.statSub}>₹{(totals[topCategory.id] || 0).toLocaleString("en-IN")} · {Math.round(((totals[topCategory.id] || 0) / totalSpend) * 100)}%</Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
        )}

        <View style={s.card}>
          <Text style={s.cardTitle}>6-Month Trend</Text>
          <View style={s.trendBars}>
            {last6.map((m, i) => {
              const amt = getTotalForMonth(m.year, m.month);
              const pct = barMax > 0 ? amt / barMax : 0;
              const isCurrent = m.year === year && m.month === month;
              return (
                <TouchableOpacity
                  key={i}
                  style={s.trendBarCol}
                  activeOpacity={0.75}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setYear(m.year);
                    setMonth(m.month);
                  }}
                >
                  <View style={{ flex: 1, justifyContent: "flex-end", width: "100%" }}>
                    <View style={[s.trendBar, { height: `${Math.max(pct * 100, 4)}%`, backgroundColor: isCurrent ? colors.primary : colors.border }]} />
                  </View>
                  <Text style={[s.trendLabel, { color: isCurrent ? colors.primary : colors.mutedForeground }]}>
                    {MONTH_NAMES[m.month - 1].substring(0, 3)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Spending Insights</Text>
          <View style={s.insightRow}>
            <View style={s.insightBox}>
              <Text style={s.insightLabel}>PEAK SPEND DAY</Text>
              <Text style={s.insightValue}>
                {peakDayDate ? `₹${peakDayAmount.toLocaleString("en-IN")}` : "₹0"}
              </Text>
              <Text style={s.statSub}>{peakDayDate ? formatDate(peakDayDate) : "No data"}</Text>
            </View>
            <View style={s.insightBox}>
              <Text style={s.insightLabel}>TXN / ACTIVE DAY</Text>
              <Text style={s.insightValue}>
                {trackedDaysCount > 0 ? (expensesThisMonth.length / trackedDaysCount).toFixed(1) : "0.0"}
              </Text>
              <Text style={s.statSub}>Transactions density</Text>
            </View>
          </View>
          <View style={s.insightRow}>
            <View style={s.insightBox}>
              <Text style={s.insightLabel}>1ST HALF MONTH</Text>
              <Text style={s.insightValue}>₹{Math.round(firstHalfSpend).toLocaleString("en-IN")}</Text>
            </View>
            <View style={s.insightBox}>
              <Text style={s.insightLabel}>2ND HALF MONTH</Text>
              <Text style={s.insightValue}>₹{Math.round(secondHalfSpend).toLocaleString("en-IN")}</Text>
            </View>
          </View>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Payment Mode Split</Text>
          {paymentModeTotals.map((p) => {
            const pct = totalSpend > 0 ? (p.amount / totalSpend) * 100 : 0;
            return (
              <TouchableOpacity
                key={p.key}
                style={s.payRow}
                activeOpacity={0.75}
                onPress={() => {
                  Haptics.selectionAsync();
                  setDrillPaymentMode(p.key);
                }}
              >
                <View style={s.payTop}>
                  <Text style={s.payLabel}>{p.label}</Text>
                  <Text style={s.payAmt}>₹{Math.round(p.amount).toLocaleString("en-IN")} ({Math.round(pct)}%)</Text>
                </View>
                <View style={s.payTrack}>
                  <View style={[s.payFill, { width: `${pct}%` }]} />
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>Category Breakdown</Text>
          {sortedCats.length === 0 && (
            <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_400Regular", textAlign: "center", paddingVertical: 20 }}>
              No expenses this month
            </Text>
          )}
          {sortedCats.map((cat, idx) => {
            const amt = totals[cat.id] || 0;
            const pct = totalSpend > 0 ? amt / totalSpend : 0;
            const isLast = idx === sortedCats.length - 1;
            return (
              <TouchableOpacity
                key={cat.id}
                activeOpacity={0.7}
                onPress={() => { Haptics.selectionAsync(); setDrillCategory(cat.id); }}
                style={[s.catRow, isLast && { borderBottomWidth: 0 }]}
              >
                <View style={[s.catIcon, { backgroundColor: cat.lightColor }]}>
                  <Feather name={cat.icon as any} size={18} color={cat.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center" }}>
                    <Text style={s.catLabel}>{cat.label}</Text>
                    <Text style={s.catAmt}>₹{amt.toLocaleString("en-IN")}</Text>
                    <Text style={s.catPct}>{Math.round(pct * 100)}%</Text>
                  </View>
                  <View style={[s.barBg, { marginLeft: 0, marginTop: 6 }]}>
                    <View style={{ height: 4, width: `${pct * 100}%`, backgroundColor: cat.color, borderRadius: 2 }} />
                  </View>
                </View>
                <Feather name="chevron-right" size={14} color={colors.mutedForeground} style={{ marginLeft: 8 }} />
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      <Modal
        visible={!!drillCategory}
        animationType="slide"
        transparent
        onRequestClose={() => setDrillCategory(null)}
      >
        <Pressable style={s.modalOverlay} onPress={() => setDrillCategory(null)}>
          <Pressable style={[s.modalSheet, { flexShrink: 1 }]} onPress={(e) => e.stopPropagation()}>
            <View style={s.modalHandle} />
            <View style={s.modalHeader}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                {drillCat && (
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: drillCat.lightColor, alignItems: "center", justifyContent: "center" }}>
                    <Feather name={drillCat.icon as any} size={18} color={drillCat.color} />
                  </View>
                )}
                <View>
                  <Text style={s.modalTitle}>{drillCat?.label}</Text>
                  <Text style={s.modalSubtitle}>
                    ₹{(totals[drillCategory!] || 0).toLocaleString("en-IN")} · {drillExpenses.length} transactions
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setDrillCategory(null)}>
                <Feather name="x" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
            <FlatList
              style={{ flexShrink: 1 }}
              data={drillExpenses}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={true}
              initialNumToRender={15}
              maxToRenderPerBatch={10}
              windowSize={5}
              ListEmptyComponent={
                <Text style={{ color: colors.mutedForeground, textAlign: "center", padding: 32, fontFamily: "Inter_400Regular" }}>No expenses</Text>
              }
              renderItem={({ item: exp }) => (
                <View style={s.expRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.expNote}>{exp.note || drillCat?.label}</Text>
                    <Text style={s.expDate}>{formatDate(exp.date)}</Text>
                  </View>
                  <Text style={[s.expAmt, { color: drillCat?.color }]}>
                    ₹{exp.amount.toLocaleString("en-IN")}
                  </Text>
                </View>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={!!drillPaymentMode}
        animationType="slide"
        transparent
        onRequestClose={() => setDrillPaymentMode(null)}
      >
        <Pressable style={s.modalOverlay} onPress={() => setDrillPaymentMode(null)}>
          <Pressable style={[s.modalSheet, { flexShrink: 1 }]} onPress={(e) => e.stopPropagation()}>
            <View style={s.modalHandle} />
            <View style={s.modalHeader}>
              <View>
                <Text style={s.modalTitle}>
                  {(drillPaymentMode || "").toUpperCase() === "NETBANKING"
                    ? "Bank"
                    : (drillPaymentMode || "NONE").toUpperCase()}
                </Text>
                <Text style={s.modalSubtitle}>
                  ₹{paymentModeTotals.find((x) => x.key === drillPaymentMode)?.amount.toLocaleString("en-IN") || "0"} · {drillPaymentExpenses.length} transactions
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDrillPaymentMode(null)}>
                <Feather name="x" size={22} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
            <FlatList
              style={{ flexShrink: 1 }}
              data={drillPaymentExpenses}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={true}
              initialNumToRender={15}
              maxToRenderPerBatch={10}
              windowSize={5}
              ListEmptyComponent={
                <Text style={{ color: colors.mutedForeground, textAlign: "center", padding: 32, fontFamily: "Inter_400Regular" }}>No expenses</Text>
              }
              renderItem={({ item: exp }) => (
                <View style={s.expRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.expNote}>{exp.note || "Expense"}</Text>
                    <Text style={s.expDate}>{formatDate(exp.date)}</Text>
                  </View>
                  <Text style={s.expAmt}>
                    ₹{exp.amount.toLocaleString("en-IN")}
                  </Text>
                </View>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
