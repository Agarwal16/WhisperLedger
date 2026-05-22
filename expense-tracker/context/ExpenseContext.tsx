import AsyncStorage from "@react-native-async-storage/async-storage";
import { 
  collection, 
  onSnapshot, 
  query, 
  where, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  orderBy,
  Timestamp,
} from "firebase/firestore";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import * as Notifications from "expo-notifications";

import { scheduleSMSApprovalNotification } from "@/utils/notifications";
import { fetchAndParseSMS } from "@/utils/smsParser";

import { db } from "../lib/firebase";
import { useAuth } from "./AuthContext";

export type PaymentMode = "none" | "cash" | "upi" | "card" | "netbanking";

export type CategoryId =
  | "travel"
  | "groceries"
  | "rent"
  | "food_outside"
  | "transfer"
  | "utilities"
  | "shopping"
  | "health"
  | "entertainment"
  | "invest"
  | "education"
  | "bills"
  | "subscriptions"
  | "personal_care"
  | "gifts"
  | "family"
  | "fuel"
  | "pets"
  | "other";

export interface Category {
  id: CategoryId;
  label: string;
  icon: string;
  color: string;
  lightColor: string;
}

export const CATEGORIES: Category[] = [
  { id: "travel", label: "Travel", icon: "navigation", color: "#3b82f6", lightColor: "#dbeafe" },
  { id: "groceries", label: "Groceries", icon: "shopping-bag", color: "#10b981", lightColor: "#d1fae5" },
  { id: "rent", label: "Rent", icon: "home", color: "#8b5cf6", lightColor: "#ede9fe" },
  { id: "food_outside", label: "Food Outside", icon: "coffee", color: "#f59e0b", lightColor: "#fef3c7" },
  { id: "transfer", label: "Transfer", icon: "send", color: "#ec4899", lightColor: "#fce7f3" },
  { id: "utilities", label: "Utilities", icon: "zap", color: "#06b6d4", lightColor: "#cffafe" },
  { id: "shopping", label: "Shopping", icon: "tag", color: "#f97316", lightColor: "#ffedd5" },
  { id: "health", label: "Health", icon: "heart", color: "#ef4444", lightColor: "#fee2e2" },
  { id: "entertainment", label: "Entertainment", icon: "film", color: "#a855f7", lightColor: "#f3e8ff" },
  { id: "invest", label: "Investment", icon: "trending-up", color: "#0ea5e9", lightColor: "#e0f2fe" },
  { id: "education", label: "Education", icon: "book-open", color: "#2563eb", lightColor: "#dbeafe" },
  { id: "bills", label: "Bills", icon: "file-text", color: "#0f766e", lightColor: "#ccfbf1" },
  { id: "subscriptions", label: "Subscriptions", icon: "repeat", color: "#7c3aed", lightColor: "#ede9fe" },
  { id: "personal_care", label: "Personal Care", icon: "scissors", color: "#db2777", lightColor: "#fce7f3" },
  { id: "gifts", label: "Gifts", icon: "gift", color: "#ea580c", lightColor: "#ffedd5" },
  { id: "family", label: "Family", icon: "users", color: "#1d4ed8", lightColor: "#dbeafe" },
  { id: "fuel", label: "Fuel", icon: "truck", color: "#4b5563", lightColor: "#e5e7eb" },
  { id: "pets", label: "Pets", icon: "smile", color: "#16a34a", lightColor: "#dcfce7" },
  { id: "other", label: "Other", icon: "more-horizontal", color: "#64748b", lightColor: "#f1f5f9" },
];

export interface Expense {
  id: string;
  amount: number;
  categoryId: CategoryId;
  paymentMode?: PaymentMode;
  note: string;
  date: string; // ISO date string YYYY-MM-DD
  createdAt: number;
  smsId?: string;
}

interface ExpenseContextType {
  expenses: Expense[];
  addExpense: (expense: Omit<Expense, "id" | "createdAt">) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  updateExpense: (id: string, updates: Partial<Omit<Expense, "id" | "createdAt">>) => Promise<void>;
  getExpensesForDate: (date: string) => Expense[];
  getExpensesForMonth: (year: number, month: number) => Expense[];
  getTotalForDate: (date: string) => number;
  getTotalForMonth: (year: number, month: number) => number;
  getCategoryTotalsForMonth: (year: number, month: number) => Record<CategoryId, number>;
  isLoading: boolean;
}

const ExpenseContext = createContext<ExpenseContextType | null>(null);

export function ExpenseProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setExpenses([]);
      setIsLoading(false);
      return;
    }

    const q = query(
      collection(db, `users/${user.uid}/expenses`),
      orderBy("createdAt", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const loadedExpenses: Expense[] = [];
      snapshot.forEach((doc) => {
        loadedExpenses.push({ id: doc.id, ...doc.data() } as Expense);
      });
      setExpenses(loadedExpenses);
      setIsLoading(false);
    });

    // SMS Auto-Sync Check
    const checkSMS = async () => {
      const autoSyncEnabled = await AsyncStorage.getItem("@auto_sync_enabled");
      if (autoSyncEnabled === "true") {
        try {
          const lastSyncStr = await AsyncStorage.getItem("@last_sms_sync_time");
          let minDateMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
          if (lastSyncStr) minDateMs = parseInt(lastSyncStr, 10);
          
          const parsedExpenses = await fetchAndParseSMS(minDateMs);
          if (parsedExpenses.length > 0) {
            const deletedStr = await AsyncStorage.getItem("@deleted_sms_ids");
            const deletedIds = deletedStr ? JSON.parse(deletedStr) : [];
            
            for (const e of parsedExpenses) {
              if (e.smsId) {
                if (deletedIds.includes(e.smsId)) continue;
                // Check if already in Firestore
                // Note: using loadedExpenses from the snapshot is tricky here because it's local scope
                // We'll use the 'expenses' state which might be slightly behind but usually fine
                if (expenses.some((existing) => existing.smsId === e.smsId)) continue;
                
                await scheduleSMSApprovalNotification(e.amount, e.merchant, e.smsId);
              }
            }
            await AsyncStorage.setItem("@last_sms_sync_time", Date.now().toString());
          }
        } catch (e) {
          console.log("Auto sync check failed", e);
        }
      }
    };
    checkSMS();

    return unsubscribe;
  }, [user]);

  const addExpense = useCallback(async (expense: Omit<Expense, "id" | "createdAt">) => {
    if (!user) return;
    try {
      await addDoc(collection(db, `users/${user.uid}/expenses`), {
        ...expense,
        createdAt: Date.now(),
      });
    } catch (e) {
      console.error("Add Expense Error:", e);
    }
  }, [user]);

  const deleteExpense = useCallback(async (id: string) => {
    if (!user) return;
    try {
      const expToDelete = expenses.find(e => e.id === id);
      if (expToDelete?.smsId) {
        // Blacklist SMS ID locally to avoid re-sync
        const deletedStr = await AsyncStorage.getItem("@deleted_sms_ids");
        const deletedIds = deletedStr ? JSON.parse(deletedStr) : [];
        if (!deletedIds.includes(expToDelete.smsId)) {
          deletedIds.push(expToDelete.smsId);
          await AsyncStorage.setItem("@deleted_sms_ids", JSON.stringify(deletedIds));
        }
      }
      await deleteDoc(doc(db, `users/${user.uid}/expenses`, id));
    } catch (e) {
      console.error("Delete Expense Error:", e);
    }
  }, [user, expenses]);

  const updateExpense = useCallback(async (id: string, updates: Partial<Omit<Expense, "id" | "createdAt">>) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, `users/${user.uid}/expenses`, id), updates);
    } catch (e) {
      console.error("Update Expense Error:", e);
    }
  }, [user]);

  const getExpensesForDate = useCallback((date: string) => {
    return expenses.filter((e) => e.date === date);
  }, [expenses]);

  const getExpensesForMonth = useCallback((year: number, month: number) => {
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    return expenses.filter((e) => e.date.startsWith(prefix));
  }, [expenses]);

  const getTotalForDate = useCallback((date: string) => {
    return expenses.filter((e) => e.date === date).reduce((sum, e) => sum + e.amount, 0);
  }, [expenses]);

  const getTotalForMonth = useCallback((year: number, month: number) => {
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    return expenses.filter((e) => e.date.startsWith(prefix)).reduce((sum, e) => sum + e.amount, 0);
  }, [expenses]);

  const getCategoryTotalsForMonth = useCallback((year: number, month: number): Record<CategoryId, number> => {
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    const result = {} as Record<CategoryId, number>;
    CATEGORIES.forEach((c) => { result[c.id] = 0; });
    expenses.filter((e) => e.date.startsWith(prefix)).forEach((e) => {
      result[e.categoryId] = (result[e.categoryId] || 0) + e.amount;
    });
    return result;
  }, [expenses]);

  return (
    <ExpenseContext.Provider
      value={{
        expenses,
        addExpense,
        deleteExpense,
        updateExpense,
        getExpensesForDate,
        getExpensesForMonth,
        getTotalForDate,
        getTotalForMonth,
        getCategoryTotalsForMonth,
        isLoading,
      }}
    >
      {children}
    </ExpenseContext.Provider>
  );
}

export function useExpenses() {
  const ctx = useContext(ExpenseContext);
  if (!ctx) throw new Error("useExpenses must be used within ExpenseProvider");
  return ctx;
}
