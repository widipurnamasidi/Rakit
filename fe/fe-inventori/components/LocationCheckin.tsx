"use client";

import { useState } from "react";
import { MapPin } from "@phosphor-icons/react";
import Button from "@/components/Button";
import { getCurrentLocation, GeoError } from "@/lib/geolocation";
import { normalizeError } from "@/lib/errors";
import { checkin } from "@/services/locations";

export default function LocationCheckin() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function send() {
    setBusy(true);
    setMessage(null);
    try {
      await checkin(await getCurrentLocation());
      setMessage({ kind: "ok", text: "Lokasi berhasil dikirim." });
    } catch (error) {
      setMessage({
        kind: "error",
        text: error instanceof GeoError ? error.message : normalizeError(error).message,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-[18px] border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <MapPin size={24} weight="duotone" className="mt-0.5 shrink-0" aria-hidden />
        <div>
          <h2 className="font-semibold">Lokasi saya</h2>
          <p className="text-sm text-muted">Kirim posisi GPS saat ini. Lokasi hanya dicatat selama Anda memegang alat.</p>
        </div>
      </div>
      {message && <p role={message.kind === "ok" ? "status" : "alert"} className={`text-sm ${message.kind === "ok" ? "text-ok-ink" : "text-danger-ink"}`}>{message.text}</p>}
      <Button loading={busy} onClick={send}>Kirim lokasi saya</Button>
    </section>
  );
}
