"use client";

/**
 * A25 / A44 — browser notifications on this device. Once a person turns them on they stay on until that person
 * turns them off: the choice is remembered on the device ("laambad-push"), and while it is "on" the dashboard
 * quietly renews the subscription when the browser drops it (new service worker, expired endpoint).
 */
import { growthApi } from "@/services/api/growth";

const CHOICE = "laambad-push";

export function pushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function keyBytes(base64url: string) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function pushChoice(): "on" | "off" | null {
  try {
    const v = localStorage.getItem(CHOICE);
    return v === "on" || v === "off" ? v : null;
  } catch {
    return null;
  }
}
function setChoice(v: "on" | "off") {
  try {
    localStorage.setItem(CHOICE, v);
  } catch {
    /* private mode */
  }
}

export async function deviceSubscribed() {
  if (!pushSupported()) return false;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return !!(await reg?.pushManager.getSubscription());
}

/** asks permission (when needed), subscribes this device and saves it on the server */
export async function turnPushOn(publicKey: string) {
  const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Notifications are blocked for this site — allow them in the browser settings.");
  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
  await growthApi.pushSubscribe(sub.toJSON());
  setChoice("on");
}

export async function turnPushOff() {
  setChoice("off");
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await growthApi.pushUnsubscribe(sub.endpoint).catch(() => undefined);
    await sub.unsubscribe();
  }
}

/**
 * Keeps notifications on: when the person did not turn them off and the browser still allows them, make sure
 * this device is subscribed and known to the server (never asks for permission by itself).
 */
export async function keepPushOn(publicKey: string) {
  if (!pushSupported() || Notification.permission !== "granted" || pushChoice() === "off") return;
  try {
    await turnPushOn(publicKey);
  } catch {
    /* tried again on the next visit */
  }
}
