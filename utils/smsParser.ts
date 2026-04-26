import { PermissionsAndroid, Platform } from "react-native";
import { CategoryId, PaymentMode } from "@/context/ExpenseContext";

let SmsAndroid: any = null;
try {
  // @ts-ignore
  SmsAndroid = require("react-native-get-sms-android").default;
} catch (e) {
  console.warn("react-native-get-sms-android not available in this environment.");
}

export interface ParsedSMS {
  amount: number;
  merchant: string;
  date: string;
  categoryId: CategoryId;
  paymentMode: PaymentMode;
  note: string;
  smsId: string;
}

export async function requestSmsPermission(): Promise<boolean> {
  if (!SmsAndroid) {
    // Mock Mode for Expo Go
    return true;
  }
  
  if (Platform.OS !== "android") return false;
  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_SMS,
      {
        title: "SMS Permission",
        message: "We need access to your SMS to automatically track expenses.",
        buttonNeutral: "Ask Me Later",
        buttonNegative: "Cancel",
        buttonPositive: "OK",
      }
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch (err) {
    console.warn(err);
    return false;
  }
}

export async function fetchAndParseSMS(minDateMs: number): Promise<ParsedSMS[]> {
  if (!SmsAndroid) {
    // MOCK MODE FOR EXPO GO
    return [
      {
        amount: 250,
        merchant: "Zomato",
        date: new Date().toISOString().split("T")[0],
        categoryId: "food_outside",
        paymentMode: "upi",
        note: "Auto-synced: Zomato Order",
        smsId: "mock_sms_zomato_1"
      },
      {
        amount: 1500,
        merchant: "Amazon",
        date: new Date().toISOString().split("T")[0],
        categoryId: "shopping",
        paymentMode: "card",
        note: "Auto-synced: Amazon India",
        smsId: "mock_sms_amazon_1"
      }
    ];
  }

  if (Platform.OS !== "android") {
    throw new Error("SMS parsing is only available on Android");
  }

  return new Promise((resolve, reject) => {
    SmsAndroid.list(
      JSON.stringify({
        box: "inbox",
        minDate: minDateMs,
      }),
      (fail: string) => {
        reject(new Error(fail));
      },
      (count: number, smsListStr: string) => {
        try {
          const smsList = JSON.parse(smsListStr);
          const parsed = parseMessages(smsList);
          resolve(parsed);
        } catch (e) {
          reject(e);
        }
      }
    );
  });
}

function parseMessages(messages: any[]): ParsedSMS[] {
  const results: ParsedSMS[] = [];
  
  // Robust regex for Indian Banking SMS
  const amountRegex = /(?:Rs\.?|INR|₹)\s*([\d,]+\.?\d*)/i;
  const debitRegex = /debited|spent|paid|deducted/i;
  const creditRegex = /credited|reversed|refunded/i;
  
  for (const msg of messages) {
    const text = msg.body || "";
    
    // 1. Check if it's a debit transaction
    const isDebit = debitRegex.test(text);
    const isCredit = creditRegex.test(text);
    
    if (!isDebit || isCredit) continue;

    // 2. Extract Amount
    const amountMatch = text.match(amountRegex);
    if (!amountMatch) continue;

    const amount = parseFloat(amountMatch[1].replace(/,/g, ""));
    if (isNaN(amount) || amount <= 0) continue;

    // 3. Extract Merchant (heuristics for Indian SMS)
    let merchant = "Unknown Merchant";
    
    // Look for common merchant prefixes
    const toMatch = text.match(/(?:to|at|info|vpa|paid to|transfer to)\s+([a-zA-Z0-9@\.\s]+?)(?:\s+on|\s+via|\s+ref|\s+upi|\.|\n|-|$)/i);
    if (toMatch && toMatch[1]) {
      merchant = toMatch[1].trim();
    } else {
      // Sometimes it says "by XXXX"
      const byMatch = text.match(/(?:by)\s+([a-zA-Z0-9@\.\s]+?)(?:\s+on|\s+via|\.|\n|-|$)/i);
      if (byMatch && byMatch[1]) {
        merchant = byMatch[1].trim();
      }
    }

    // Clean up merchant name
    if (merchant.length > 25) merchant = merchant.substring(0, 25) + "...";

    // 4. Determine Payment Mode
    let paymentMode: PaymentMode = "card";
    if (/upi|vpa/i.test(text)) paymentMode = "upi";
    else if (/netbanking|net banking/i.test(text)) paymentMode = "netbanking";
    else if (/cash/i.test(text)) paymentMode = "cash";

    // 5. Format Date
    const dateObj = new Date(msg.date);
    const isoDate = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;

    results.push({
      amount,
      merchant,
      date: isoDate,
      categoryId: "other", // Default category, user can edit later
      paymentMode,
      note: `Auto-synced: ${merchant}`,
      smsId: msg._id ? String(msg._id) : `sms_${amount}_${isoDate}_${merchant.replace(/\s+/g, '')}`
    });
  }
  
  return results;
}
