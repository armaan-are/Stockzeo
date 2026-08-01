"use client";

import {
  createGuestPortfolio,
  normalizeGuestPortfolio,
  type GuestPortfolioState,
} from "@/lib/guest/portfolio";

export type StoredGuestPortfolio = {
  signedState: string;
  state: GuestPortfolioState;
};

const DATABASE_NAME = "stockzeo-guest";
const DATABASE_VERSION = 1;
const STORE_NAME = "portfolio";
const CURRENT_KEY = "current";
const VERSION_KEY = "stockzeo.guest.version";
const CHANNEL_NAME = "stockzeo-guest-updates";
const WRITE_LOCK_NAME = "stockzeo-guest-write";

export async function withGuestPortfolioWriteLock<T>(operation: () => Promise<T>) {
  if (!("locks" in navigator)) return operation();
  return navigator.locks.request(WRITE_LOCK_NAME, { mode: "exclusive" }, operation);
}

export async function loadGuestPortfolio(): Promise<StoredGuestPortfolio> {
  const database = await openDatabase();
  const stored = await requestResult<StoredGuestPortfolio | undefined>(
    database.transaction(STORE_NAME).objectStore(STORE_NAME).get(CURRENT_KEY)
  );
  database.close();

  if (stored) {
    try {
      return {
        signedState: typeof stored.signedState === "string" ? stored.signedState : "",
        state: normalizeGuestPortfolio(stored.state),
      };
    } catch {
      await clearGuestPortfolio();
    }
  }

  const fresh = {
    signedState: "",
    state: createGuestPortfolio(crypto.randomUUID()),
  };
  await saveGuestPortfolio(fresh);
  return fresh;
}

export async function saveGuestPortfolio(value: StoredGuestPortfolio) {
  const normalized: StoredGuestPortfolio = {
    signedState: value.signedState,
    state: normalizeGuestPortfolio(value.state),
  };
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put(normalized, CURRENT_KEY);
  await transactionComplete(transaction);
  database.close();
  try {
    window.localStorage.setItem(VERSION_KEY, String(normalized.state.version));
  } catch {
    // IndexedDB is authoritative; localStorage is only a version hint.
  }
  broadcastUpdate();
}

export async function clearGuestPortfolio() {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).delete(CURRENT_KEY);
  await transactionComplete(transaction);
  database.close();
  try {
    window.localStorage.removeItem(VERSION_KEY);
  } catch {
    // Some privacy modes disable localStorage while leaving IndexedDB available.
  }
  broadcastUpdate();
}

export function subscribeToGuestPortfolio(callback: () => void) {
  const channel = "BroadcastChannel" in window ? new BroadcastChannel(CHANNEL_NAME) : null;
  const handleMessage = () => callback();
  channel?.addEventListener("message", handleMessage);
  window.addEventListener(CHANNEL_NAME, handleMessage);

  return () => {
    channel?.removeEventListener("message", handleMessage);
    channel?.close();
    window.removeEventListener(CHANNEL_NAME, handleMessage);
  };
}

function broadcastUpdate() {
  window.dispatchEvent(new Event(CHANNEL_NAME));

  if ("BroadcastChannel" in window) {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ updated: true });
    channel.close();
  }
}

function openDatabase() {
  if (!("indexedDB" in window)) {
    throw new Error("This browser does not provide persistent local storage.");
  }

  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Unable to open guest portfolio storage."));
    request.onblocked = () => reject(new Error("Guest portfolio storage is blocked."));
  });
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("Unable to read guest portfolio storage."));
  });
}

function transactionComplete(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(new Error("Unable to save guest portfolio."));
    transaction.onabort = () => reject(new Error("Guest portfolio save was interrupted."));
  });
}
