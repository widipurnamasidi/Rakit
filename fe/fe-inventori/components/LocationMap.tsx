"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import { EVENT_LABEL, type LatestPosition, type LocationEntry } from "@/services/locations";

const BANDUNG: [number, number] = [-6.9175, 107.6191];
const escapeHtml = (value = "") => value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
const formatDate = (value: string) => new Date(value).toLocaleString("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export default function LocationMap({
  latest,
  history,
  focus,
}: {
  latest: LatestPosition[];
  history: LocationEntry[];
  focus?: string | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const library = useRef<typeof import("leaflet") | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import("leaflet").then((leaflet) => {
      if (cancelled || !box.current || map.current) return;
      library.current = leaflet;
      map.current = leaflet.map(box.current).setView(BANDUNG, 11);
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(map.current);
      layer.current = leaflet.layerGroup().addTo(map.current);
      setReady(true);
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const leaflet = library.current;
    if (!leaflet || !map.current || !layer.current) return;
    layer.current.clearLayers();
    const shownHistory = focus ? history.filter((entry) => entry.technicianId === focus) : history;
    const bounds: [number, number][] = [];

    if (focus && shownHistory.length > 1) {
      const track = [...shownHistory]
        .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
        .map((entry): [number, number] => [entry.lat, entry.lng]);
      leaflet.polyline(track, { color: "#2563eb", weight: 3, opacity: 0.7 }).addTo(layer.current);
      bounds.push(...track);
    }
    for (const entry of shownHistory) {
      leaflet.circleMarker([entry.lat, entry.lng], {
        radius: 4,
        color: "#64748b",
        weight: 1,
        fillOpacity: 0.5,
      }).bindPopup(
        `${escapeHtml(entry.technicianName)}<br>${EVENT_LABEL[entry.event]}${entry.serial ? ` · ${escapeHtml(entry.equipmentName)} (${escapeHtml(entry.serial)})` : ""}<br>${formatDate(entry.at)}`,
      ).addTo(layer.current);
    }
    for (const position of latest) {
      if (focus && position.technicianId !== focus) continue;
      const point: [number, number] = [position.lat, position.lng];
      bounds.push(point);
      leaflet.circleMarker(point, {
        radius: 10,
        color: position.stale ? "#6b7280" : "#15803d",
        weight: 3,
        fillOpacity: 0.8,
      }).bindTooltip(escapeHtml(position.technicianName), { permanent: true, direction: "top", offset: [0, -10] })
        .bindPopup(
          `<b>${escapeHtml(position.technicianName)}</b><br>Terakhir: ${formatDate(position.at)} (${EVENT_LABEL[position.event]})` +
          `${position.accuracy ? `<br>Akurasi ±${position.accuracy} m` : ""}` +
          `<br><a href="https://www.google.com/maps?q=${position.lat},${position.lng}" target="_blank" rel="noopener">Buka di Google Maps</a>`,
        ).addTo(layer.current);
    }
    if (bounds.length === 1) map.current.setView(bounds[0], 15);
    else if (bounds.length > 1) map.current.fitBounds(leaflet.latLngBounds(bounds), { padding: [40, 40], maxZoom: 15 });
  }, [ready, latest, history, focus]);

  return <div ref={box} data-testid="location-map" className="h-[60vh] min-h-[320px] w-full overflow-hidden rounded-[18px] border border-line" />;
}
