import { apiFetch } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { GeoPoint } from "@/lib/geolocation";

export type LocationEvent = "borrow" | "return" | "checkin";
export type LocationEntry = {
  technicianId: string;
  technicianName?: string;
  event: LocationEvent;
  serial?: string;
  equipmentName?: string;
  lat: number;
  lng: number;
  accuracy?: number;
  at: string;
};
export type LatestPosition = LocationEntry & { stale: boolean; holding: number };

export const EVENT_LABEL: Record<LocationEvent, string> = {
  borrow: "Pinjam",
  return: "Kembali",
  checkin: "Check-in",
};

export async function checkin(location: GeoPoint) {
  return (await apiFetch<{ id: string; at: string }>("/locations/checkin", {
    method: "POST",
    token: getToken(),
    body: JSON.stringify({ location }),
  })).data;
}

export async function listLocations(days = 7): Promise<{ latest: LatestPosition[]; history: LocationEntry[]; staleHours: number }> {
  return (await apiFetch<{ latest: LatestPosition[]; history: LocationEntry[]; staleHours: number }>("/locations", {
    token: getToken(),
    query: { days },
  })).data;
}
