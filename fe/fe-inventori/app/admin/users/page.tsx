"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Modal from "@/components/Modal";
import ResourceManager from "@/components/ResourceManager";
import type { Field } from "@/components/ResourceForm";
import { useToast } from "@/components/Toast";
import { reportError } from "@/lib/handle-error";
import {
  userPayload,
  usersAdmin,
  resendUserActivation,
  setUserActive,
  type AppUser,
  type UserInput,
} from "@/services/users";

function ResendActivationButton({
  user,
  reload,
}: {
  user: AppUser;
  reload: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const notify = useToast();
  const router = useRouter();

  async function resend() {
    setLoading(true);
    try {
      await resendUserActivation(user._id);
      notify("Tautan aktivasi dikirim ulang.", "success");
      reload();
    } catch (error) {
      reportError(error, {
        notify,
        onSession: () => router.replace("/auth/login"),
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      size="sm"
      variant="secondary"
      loading={loading}
      onClick={resend}
    >
      Kirim ulang aktivasi
    </Button>
  );
}

function UserStatusButton({
  user,
  reload,
}: {
  user: AppUser;
  reload: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const notify = useToast();
  const router = useRouter();

  async function updateStatus() {
    setLoading(true);
    try {
      await setUserActive(user._id, !user.isActive);
      notify(
        user.isActive ? "Pengguna dinonaktifkan." : "Pengguna diaktifkan.",
        "success",
      );
      setConfirming(false);
      reload();
    } catch (error) {
      reportError(error, {
        notify,
        onSession: () => router.replace("/auth/login"),
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button
        size="sm"
        variant={user.isActive ? "danger" : "secondary"}
        onClick={() => setConfirming(true)}
      >
        {user.isActive ? "Nonaktifkan" : "Aktifkan"}
      </Button>
      {confirming && (
        <Modal
          title={user.isActive ? "Nonaktifkan pengguna?" : "Aktifkan pengguna?"}
          onClose={() => setConfirming(false)}
        >
          <p className="mb-4 text-sm text-muted">
            {user.isActive
              ? `Pengguna ${user.name} tidak dapat login setelah dinonaktifkan. Semua data tetap tersimpan.`
              : `Pengguna ${user.name} dapat login kembali setelah diaktifkan.`}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setConfirming(false)}
              disabled={loading}
            >
              Batal
            </Button>
            <Button
              variant={user.isActive ? "danger" : "primary"}
              loading={loading}
              onClick={updateStatus}
            >
              {user.isActive ? "Ya, nonaktifkan" : "Ya, aktifkan"}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

const fields: Field[] = [
  { name: "name", label: "Nama Lengkap", type: "text", required: true },
  { name: "email", label: "Alamat Email", type: "text", required: true },
  {
    name: "password",
    label: "Password (opsional saat buat baru, kosongkan bila tak diubah)",
    type: "password",
    required: false, // <-- Biarkan false agar form Tambah Pengguna tidak error
  },
  {
    name: "role",
    label: "Peran",
    type: "select",
    required: true,
    options: [
      { value: "technician", label: "Teknisi" },
      { value: "admin", label: "Admin" },
    ],
  },
];

export default function UsersPage() {
  return (
    <ResourceManager<AppUser, UserInput>
      title="Pengguna"
      columns={[
        { header: "Nama", render: (r) => r.name },
        { header: "Email", render: (r) => r.email },
        {
          header: "Peran",
          render: (r) => (r.role === "admin" ? "Admin" : "Teknisi"),
        },
        {
          header: "Status",
          render: (r) => (
            <Badge tone={r.isActive ? "ok" : "neutral"}>
              {r.isActive
                ? "Aktif"
                : r.hasPassword
                  ? "Nonaktif"
                  : "Menunggu Aktivasi"}
            </Badge>
          ),
        },
      ]}
      load={(page, q) =>
        usersAdmin.list({
          page,
          limit: 10,
          search: q?.search,
          role: q?.filter || undefined,
        })
      }
      searchable
      searchPlaceholder="Cari nama atau email"
      filterLabel="Peran"
      filters={[
        { value: "", label: "Semua" },
        { value: "admin", label: "Admin" },
        { value: "technician", label: "Teknisi" },
      ]}
      fields={fields}
      newValues={{ role: "technician" }}
      toValues={(r) => ({
        name: r.name,
        email: r.email,
        password: "", // Kosongkan password saat load edit
        role: r.role,
        isActive: r.isActive,
      })}
      toPayload={userPayload}
      create={(p) => usersAdmin.create(p)}
      update={(row, p) => usersAdmin.update(row._id, p)}
      rowActions={(row, reload) =>
        row.role !== "technician" ? null : (
          <>
            {!row.isActive && !row.hasPassword && (
              <ResendActivationButton user={row} reload={reload} />
            )}
            {(row.isActive || row.hasPassword) && (
              <UserStatusButton user={row} reload={reload} />
            )}
          </>
        )
      }
    />
  );
}
