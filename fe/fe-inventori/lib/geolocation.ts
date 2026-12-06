export type GeoPoint = { lat: number; lng: number; accuracy?: number };

export class GeoError extends Error {
  constructor(public kind: "unsupported" | "denied" | "unavailable" | "timeout") {
    const messages = {
      unsupported: "Browser ini tidak mendukung lokasi. Buka aplikasi lewat Chrome atau Safari di HP.",
      denied: "Izin lokasi ditolak. Aktifkan izin lokasi melalui ikon gembok di alamat browser.",
      unavailable: "GPS belum mendapat sinyal. Nyalakan Lokasi/GPS dan pindah ke tempat terbuka.",
      timeout: "Lokasi terlalu lama didapatkan. Pastikan GPS menyala dan internet stabil.",
    };
    super(messages[kind]);
  }
}

export function getCurrentLocation(timeoutMs = 15_000): Promise<GeoPoint> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.reject(new GeoError("unsupported"));
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: Number.isFinite(position.coords.accuracy) ? Math.round(position.coords.accuracy) : undefined,
      }),
      (error) => reject(new GeoError(error.code === 1 ? "denied" : error.code === 3 ? "timeout" : "unavailable")),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}
