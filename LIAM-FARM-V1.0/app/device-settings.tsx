"use client";
import { useEffect, useState } from "react";
import { browserClient } from "../lib/supabase";
export default function DeviceSettings({
  user,
  online,
  refreshKey,
}: {
  user?: string;
  online: boolean;
  refreshKey: string;
}) {
  const [target, setTarget] = useState(""),
    [enabled, setEnabled] = useState(true),
    [mode, setMode] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void (async () => {
      const installed =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone;
      const supported =
        window.isSecureContext &&
        "serviceWorker" in navigator &&
        "PushManager" in window &&
        "Notification" in window;
      if (!live) return;
      setMode(
        !supported
          ? "Notifikasi push tidak tersedia di mode ini."
          : `${installed ? "Aplikasi terinstal" : "Tab peramban"} · Izin notifikasi ${{ granted: "diberikan", denied: "diblokir", default: "belum dipilih" }[Notification.permission]}`,
      );
      if (!supported || !user || !online) {
        setTarget("");
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) {
        if (live) setTarget("");
        return;
      }
      const { data } = await browserClient()
        .from("push_subscriptions")
        .select("id,reminders_enabled")
        .eq("user_id", user)
        .eq("endpoint", subscription.endpoint)
        .maybeSingle();
      if (live) {
        setTarget(data?.id || "");
        setEnabled(data?.reminders_enabled ?? true);
      }
    })().catch(() => {
      if (live) setMessage("Status perangkat tidak dapat diperiksa.");
    });
    return () => {
      live = false;
    };
  }, [user, online, refreshKey]);
  async function toggle() {
    setBusy(true);
    const { error } = await browserClient()
      .from("push_subscriptions")
      .update({ reminders_enabled: !enabled })
      .eq("id", target)
      .eq("user_id", user)
      .select("id")
      .single();
    if (error) setMessage("Preferensi pengingat tidak dapat disimpan.");
    else {
      setEnabled(!enabled);
      setMessage(
        enabled
          ? "Pengingat dijeda pada perangkat ini."
          : "Pengingat diaktifkan kembali.",
      );
    }
    setBusy(false);
  }
  return (
    <div className="editor">
      <p>{mode}</p>
      {!user && (
        <p>Masuk untuk mendaftarkan perangkat dan mengelola pengingat.</p>
      )}
      {target && (
        <label className="inline-check">
          <input
            type="checkbox"
            checked={enabled}
            disabled={busy || !online}
            onChange={() => void toggle()}
          />{" "}
          Kirim pengingat kegiatan ke perangkat ini
        </label>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
