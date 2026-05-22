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
    // Expo Go or non-native runtime cannot read SMS.
    return false;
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
  if (!SmsAndroid || Platform.OS !== "android") {
    return [];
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
      (_count: number, smsListStr: string) => {
        try {
          const smsList = JSON.parse(smsListStr);
          resolve(parseMessages(Array.isArray(smsList) ? smsList : []));
        } catch (e) {
          reject(e);
        }
      }
    );
  });
}

function parseMessages(messages: any[]): ParsedSMS[] {
  const results: ParsedSMS[] = [];
  const seen = new Set<string>();

  const amountRegex = /(?:Rs\.?|INR|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
  const debitRegex = /debited|spent|paid|deducted|purchase|txn|transaction|dr\b|withdrawn/i;
  const creditRegex = /credited|reversed|refunded|cr\b/i;

  for (const msg of messages) {
    const text = String(msg?.body || "").replace(/\s+/g, " ").trim();
    if (!text) continue;

    const isDebit = debitRegex.test(text);
    const isCredit = creditRegex.test(text);
    if (!isDebit || isCredit) continue;

    const amountMatch = text.match(amountRegex);
    if (!amountMatch?.[1]) continue;

    const amount = parseFloat(amountMatch[1].replace(/,/g, ""));
    if (Number.isNaN(amount) || amount <= 0) continue;

    let merchant = "Unknown Merchant";
    const toMatch = text.match(
      /(?:to|at|info|vpa|paid to|transfer to|merchant)\s+([a-zA-Z0-9@&._\-\s]+?)(?:\s+on|\s+via|\s+ref|\s+upi|\.|\n|-|$)/i
    );
    if (toMatch?.[1]) {
      merchant = toMatch[1].trim();
    } else {
      const byMatch = text.match(
        /(?:by)\s+([a-zA-Z0-9@&._\-\s]+?)(?:\s+on|\s+via|\.|\n|-|$)/i
      );
      if (byMatch?.[1]) merchant = byMatch[1].trim();
    }

    merchant = merchant.replace(/[^\w@\s.&-]/g, "").trim() || "Unknown Merchant";
    if (merchant.length > 25) merchant = `${merchant.substring(0, 25)}...`;

    let paymentMode: PaymentMode = "none";
    if (/upi|vpa/i.test(text)) paymentMode = "upi";
    else if (/netbanking|net banking/i.test(text)) paymentMode = "netbanking";
    else if (/card|debit card|credit card|pos/i.test(text)) paymentMode = "card";
    else if (/cash/i.test(text)) paymentMode = "cash";

    const dateObj = new Date(Number(msg?.date || Date.now()));
    if (Number.isNaN(dateObj.getTime())) continue;
    const isoDate = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;

    const smsId =
      msg?._id != null
        ? String(msg._id)
        : `sms_${amount}_${isoDate}_${merchant.replace(/\s+/g, "")}`;

    if (seen.has(smsId)) continue;
    seen.add(smsId);

    results.push({
      amount,
      merchant,
      date: isoDate,
      categoryId: "other",
      paymentMode,
      note: `Auto-synced: ${merchant}`,
      smsId,
    });
  }

  return results;
}
