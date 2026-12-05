"use client";

import { useEffect, useState, type FormEvent } from "react";

type Props = {
  phone: string;
  savedPhone: string;
  phoneVerifiedAt: string | null;
  smsNotifications: boolean;
};

export default function NotificationPreferences({ phone, savedPhone, phoneVerifiedAt, smsNotifications }: Props) {
  const [verified, setVerified] = useState(Boolean(phoneVerifiedAt));
  const [smsEnabled, setSmsEnabled] = useState(smsNotifications);
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const phoneSaved = phone.trim() === savedPhone;

  useEffect(() => {
    fetch("/api/push-subscriptions")
      .then(async (response) => {
        const result = (await response.json()) as { subscribed?: boolean };
        if (response.ok && typeof result.subscribed === "boolean") setPushEnabled(result.subscribed);
      })
      .catch(() => setError("Push notification status could not be loaded."));
  }, []);

  async function sendCode() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/notifications/sms/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send" }),
      });
      const result = (await response.json()) as { error?: string; sent?: boolean };
      if (!response.ok || !result.sent) {
        setError(result.error ?? "The verification code could not be sent.");
        return;
      }
      setCodeSent(true);
      setMessage(`A verification code was sent to ${phone}.`);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/notifications/sms/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", code }),
      });
      const result = (await response.json()) as { error?: string; verified?: boolean };
      if (!response.ok || !result.verified) {
        setError(result.error ?? "That code could not be verified.");
        return;
      }
      setVerified(true);
      setCodeSent(false);
      setCode("");
      setMessage("Phone number verified. You can now opt in to SMS alerts.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleSms(enabled: boolean) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ smsNotifications: enabled }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error ?? "SMS preference could not be saved.");
        return;
      }
      setSmsEnabled(enabled);
      setMessage(enabled ? "SMS notifications enabled." : "SMS notifications disabled.");
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePush() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
        throw new Error("This browser does not support Web Push notifications.");
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      const current = await registration.pushManager.getSubscription();
      if (pushEnabled && current) {
        const response = await fetch("/api/push-subscriptions", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: current.endpoint }),
        });
        const result = (await response.json()) as { error?: string };
        if (!response.ok) throw new Error(result.error ?? "Push notifications could not be disabled.");
        await current.unsubscribe();
        setPushEnabled(false);
        setMessage("Browser push notifications disabled.");
        return;
      }
      if (!publicKey) throw new Error("Web Push is not configured yet.");
      const permission = await Notification.requestPermission();
      if (permission !== "granted") throw new Error("Allow notifications in your browser to enable push alerts.");
      const subscription = current ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeBase64Url(publicKey),
      });
      const response = await fetch("/api/push-subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Push notifications could not be enabled.");
      setPushEnabled(true);
      setMessage("Browser push notifications enabled.");
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Push notifications could not be changed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="dashboard-card notification-preferences">
      <div className="dashboard-card-heading"><div><p className="section-kicker">ALERT DELIVERY</p><h2>SMS and browser notifications</h2></div></div>
      {(error || message) && <p className={error ? "form-error" : "form-success"} role={error ? "alert" : "status"}>{error || message}</p>}
      <div className="notification-preference-row">
        <div>
          <strong>SMS job alerts and application updates</strong>
          <p>{phone ? `Phone: ${phone}${verified ? " · verified" : ""}` : "Add and save an international-format phone number in your profile first."}</p>
        </div>
        {phone && !verified && <button className="button button-outline" disabled={busy || !phoneSaved} onClick={sendCode} type="button">{codeSent ? "Resend code" : "Verify phone"}</button>}
        {verified && <label className="visibility-option"><input checked={smsEnabled} className="visibility-checkbox" disabled={busy} onChange={(event) => void toggleSms(event.target.checked)} type="checkbox" /> Enable SMS</label>}
      </div>
      {phone && !phoneSaved && <p className="label-hint">Save this phone number in your profile before requesting a verification code.</p>}
      {codeSent && <form className="sms-code-form" onSubmit={verifyCode}>
        <label>Verification code<input autoComplete="one-time-code" inputMode="numeric" maxLength={10} onChange={(event) => setCode(event.target.value)} required value={code} /></label>
        <button className="button button-outline" disabled={busy} type="submit">{busy ? "Checking..." : "Confirm code"}</button>
      </form>}
      <div className="notification-preference-row">
        <div><strong>Browser push notifications</strong><p>Receive new job matches and application updates in this browser.</p></div>
        <button className="button button-outline" disabled={busy} onClick={togglePush} type="button">
          {pushEnabled ? "Disable push" : "Enable push"}
        </button>
      </div>
    </section>
  );
}

function decodeBase64Url(value: string) {
  const padding = "=".repeat((4 - value.length % 4) % 4);
  const base64 = `${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}
