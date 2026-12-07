"use client";

import React, { useState } from "react";
import { Camera, Pencil, Plus, Trash2, X } from "lucide-react";
import { BarberAvatar } from "@/components/brand/BarberAvatar";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useBarbershop } from "@/context/BarbershopContext";
import { getInitials } from "@/lib/formatters";
import { resizeImageToDataUrl } from "@/lib/image-resize";
import type { Barber } from "@/types/database";

export default function AdminBarbersPage() {
  const { barbers, addBarber, updateBarber, deleteBarber } = useBarbershop();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Barber | null>(null);

  const [name, setName] = useState("");
  const [role, setRole] = useState("Barbeiro");
  const [specialty, setSpecialty] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [photoError, setPhotoError] = useState("");
  const [processingPhoto, setProcessingPhoto] = useState(false);

  function openCreate() {
    setEditing(null);
    setName("");
    setRole("Barbeiro");
    setSpecialty("");
    setAvatarUrl(undefined);
    setPhotoError("");
    setModalOpen(true);
  }

  function openEdit(barber: Barber) {
    setEditing(barber);
    setName(barber.name);
    setRole(barber.role);
    setSpecialty(barber.specialty);
    setAvatarUrl(barber.avatarUrl);
    setPhotoError("");
    setModalOpen(true);
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError("");
    setProcessingPhoto(true);
    try {
      const dataUrl = await resizeImageToDataUrl(file, 280);
      setAvatarUrl(dataUrl);
    } catch {
      setPhotoError("Não foi possível carregar essa imagem. Tente outra foto.");
    } finally {
      setProcessingPhoto(false);
      e.target.value = "";
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    if (editing) {
      updateBarber(editing.id, {
        name: name.trim(),
        role: role.trim() || "Barbeiro",
        specialty: specialty.trim(),
        avatarUrl,
      });
    } else {
      addBarber({
        name: name.trim(),
        role: role.trim() || "Barbeiro",
        specialty: specialty.trim(),
        active: true,
        avatarUrl,
      });
    }

    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
            Equipe
          </p>
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            Barbeiros
          </h1>
        </div>

        <Button size="md" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Novo barbeiro
        </Button>
      </div>

      <div className="space-y-3">
        {barbers.map((barber) => (
          <div
            key={barber.id}
            className="rounded-2xl border border-border-subtle bg-surface p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <BarberAvatar
                  name={barber.name}
                  initials={barber.avatarInitials}
                  avatarUrl={barber.avatarUrl}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-foreground">
                      {barber.name}
                    </h2>
                    {!barber.active && (
                      <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                        Inativo
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-gold-400">
                    {barber.role}
                  </p>
                  {barber.specialty && (
                    <p className="mt-0.5 truncate text-xs text-zinc-400">
                      {barber.specialty}
                    </p>
                  )}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={barber.active}
                  onChange={(e) =>
                    updateBarber(barber.id, { active: e.target.checked })
                  }
                  className="h-4 w-4 accent-gold-500"
                />
                Ativo
              </label>
            </div>

            <div className="mt-3 flex gap-2 border-t border-border-subtle pt-3">
              <button
                type="button"
                onClick={() => openEdit(barber)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border-subtle bg-background px-3 text-xs font-medium text-zinc-200 hover:border-gold-500/40 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-gold-400" />
                Editar / Foto
              </button>
              <button
                type="button"
                onClick={() => deleteBarber(barber.id)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-crimson-700/50 bg-crimson-900/30 px-3 text-xs font-medium text-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remover
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-gold-500/30 bg-gold-500/5 p-4 text-xs leading-relaxed text-zinc-300">
        <p className="font-semibold text-gold-400">
          Acesso de outros barbeiros ao painel
        </p>
        <p className="mt-1">
          Para liberar login para outro barbeiro sem mostrar valores faturados,
          crie o usuário dele no Supabase em{" "}
          <span className="font-semibold text-foreground">
            Authentication → Users
          </span>{" "}
          (ex.: <code className="text-gold-300">joao@planoa.local</code>) e
          adicione o <code className="text-gold-300">user_id</code> na tabela{" "}
          <code className="text-gold-300">admin_users</code>. No login do site
          ele digita apenas o usuário (<code className="text-gold-300">joao</code>)
          e vê somente agendamentos e histórico, sem faturamento.
        </p>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar barbeiro" : "Novo barbeiro"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {/* Foto do barbeiro */}
          <div className="rounded-2xl border border-border-subtle bg-background/70 p-4">
            <label className="mb-3 block text-xs font-medium uppercase tracking-wider text-zinc-400">
              Foto do barbeiro
            </label>
            <div className="flex items-center gap-4">
              <BarberAvatar
                name={name || "Barbeiro"}
                initials={getInitials(name || "PA")}
                avatarUrl={avatarUrl}
                size="lg"
              />
              <div className="flex flex-1 flex-wrap gap-2">
                <label className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-gold-500/50 bg-gold-500/10 px-3.5 text-xs font-semibold text-gold-400 hover:bg-gold-500/20 cursor-pointer">
                  <Camera className="h-4 w-4" />
                  {processingPhoto
                    ? "Carregando..."
                    : avatarUrl
                    ? "Trocar foto"
                    : "Adicionar foto"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl(undefined)}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Remover
                  </button>
                )}
              </div>
            </div>
            {photoError && (
              <p className="mt-2 text-xs text-red-300">{photoError}</p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Nome completo
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Felipe"
              className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Cargo / Perfil
            </label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Ex.: Barbeiro"
              className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Especialidade
            </label>
            <input
              type="text"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              placeholder="Ex.: Cortes clássicos, degradê e barba na navalha"
              className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="md"
              fullWidth
              disabled={processingPhoto}
            >
              Salvar
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
