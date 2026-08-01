import { NativeModules } from "react-native";

const memoryStorage = new Map<string, string>();

const launchCompleteKey = "stockzeo:mobile-launch-complete";
const pendingStartingCashKey = "stockzeo:mobile-launch-starting-cash";
const guestTradePromptKey = "stockzeo:guest-trade-prompt-shown";

async function getAsyncStorageModule() {
  if (!NativeModules.RNCAsyncStorage) {
    return null;
  }

  try {
    return (await import("@react-native-async-storage/async-storage")).default;
  } catch {
    return null;
  }
}

async function readStorage(key: string) {
  const asyncStorage = await getAsyncStorageModule();

  if (asyncStorage) {
    return asyncStorage.getItem(key);
  }

  return memoryStorage.get(key) ?? null;
}

async function writeStorage(key: string, value: string) {
  const asyncStorage = await getAsyncStorageModule();

  if (asyncStorage) {
    await asyncStorage.setItem(key, value);
    return;
  }

  memoryStorage.set(key, value);
}

async function removeStorage(key: string) {
  const asyncStorage = await getAsyncStorageModule();

  if (asyncStorage) {
    await asyncStorage.removeItem(key);
    return;
  }

  memoryStorage.delete(key);
}

export async function isMobileLaunchComplete() {
  return (await readStorage(launchCompleteKey)) === "1";
}

export async function markMobileLaunchComplete() {
  await writeStorage(launchCompleteKey, "1");
}

export async function savePendingStartingCash(amount: number) {
  await writeStorage(pendingStartingCashKey, String(amount));
}

export async function readPendingStartingCash() {
  const value = await readStorage(pendingStartingCashKey);
  const amount = Number(value);

  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

export async function clearPendingStartingCash() {
  await removeStorage(pendingStartingCashKey);
}

export async function hasShownGuestTradePrompt() {
  return (await readStorage(guestTradePromptKey)) === "1";
}

export async function markGuestTradePromptShown() {
  await writeStorage(guestTradePromptKey, "1");
}
