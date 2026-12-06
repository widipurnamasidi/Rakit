"use client";

import { useState } from "react";
import Button from "@/components/Button";
import DataTable from "@/components/DataTable";
import FilterChips from "@/components/FilterChips";
import LocationMap from "@/components/LocationMap";
import SessionExpired from "@/components/SessionExpired";
import { useAsync } from "@/hooks/useAsync";
import { EVENT_LABEL, listLocations, type LatestPosition } from "@/services/locations";

type Row = LatestPosition & { _id: string };

const formatDate = (value: string) => new Date(value).toLocaleString("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export default function LocationsPage() {
  const [days, setDays] = useState("7");
  const [focus, setFocus] = useState<string | null>(null);
  const { state, retry } = useAsync(() => listLocations(Number(days)), `locations-${days}`);

  if (state.status === "error" && state.error.kind === "session") return <SessionExpired />;
  const data = state.status === "ready" ? state.data : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Peta teknisi</h1>
          <p className="text-sm text-muted">
            Posisi teknisi yang sedang memegang alat. Titik abu-abu berarti lokasi lama tidak diperbarui.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <FilterChips
            label="Rentang"
            options={[
              { value: "1", label: "Hari ini" },
              { value: "7", label: "7 hari" },
              { value: "30", label: "30 hari" },
            ]}
            value={days}
            onChange={(value) => { setDays(value); setFocus(null); }}
          />
          <Button variant="secondary" onClick={retry}>Muat ulang</Button>
        </div>
      </div>
      {data && <LocationMap latest={data.latest} history={data.history} focus={focus} />}
      <DataTable<Row>
        columns={[
          { header: "Teknisi", render: (row) => row.technicianName ?? "-" },
          { header: "Memegang", render: (row) => `${row.holding} alat`, numeric: true },
          { header: "Terakhir", render: (row) => `${formatDate(row.at)} · ${EVENT_LABEL[row.event]}` },
          {
            header: "Aksi",
            render: (row) => (
              <Button variant="secondary" onClick={() => setFocus(focus === row.technicianId ? null : row.technicianId)}>
                {focus === row.technicianId ? "Tampilkan semua" : "Lihat jejak"}
              </Button>
            ),
          },
        ]}
        rows={(data?.latest ?? []).map((row) => ({ ...row, _id: row.technicianId }))}
        emptyMessage="Tidak ada teknisi yang sedang memegang alat atau belum mengirim lokasi."
        status={state.status}
        errorMessage={state.status === "error" ? state.error.message : undefined}
        onRetry={retry}
      />
    </div>
  );
}
