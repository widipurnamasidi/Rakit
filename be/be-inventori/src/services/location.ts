export type GeoPoint = { lat: number; lng: number; accuracy?: number };
export type LocationEvent = "borrow" | "return" | "checkin";

const number = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export function parseLocation(body: unknown): { ok: true; location: GeoPoint } | { ok: false; message: string } {
  const location = (body as { location?: Record<string, unknown> } | null | undefined)?.location;
  if (!location || typeof location !== "object") return { ok: false, message: "lokasi wajib diaktifkan" };
  const { lat, lng, accuracy } = location;
  if (!number(lat) || !number(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return { ok: false, message: "koordinat lokasi tidak valid" };
  }
  return {
    ok: true,
    location: {
      lat,
      lng,
      accuracy: number(accuracy) && accuracy >= 0 ? Math.round(accuracy) : undefined,
    },
  };
}

export type LocationEntry = {
  technicianId: string;
  technicianName?: string;
  event: LocationEvent;
  serial?: string;
  equipmentName?: string;
  lat: number;
  lng: number;
  accuracy?: number;
  at: Date;
};

export function latestPerTechnician(entries: LocationEntry[], now: Date, staleHours: number) {
  const latest = new Map<string, LocationEntry>();
  for (const entry of entries) {
    const current = latest.get(entry.technicianId);
    if (!current || new Date(entry.at).getTime() > new Date(current.at).getTime()) {
      latest.set(entry.technicianId, entry);
    }
  }
  const limit = staleHours * 3_600_000;
  return [...latest.values()].map((entry) => ({
    ...entry,
    stale: now.getTime() - new Date(entry.at).getTime() > limit,
  }));
}
