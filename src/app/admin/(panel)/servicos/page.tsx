"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useBarbershop } from "@/context/BarbershopContext";
import { formatCurrencyBRL, formatDuration } from "@/lib/formatters";
import type { Service } from "@/types/database";

export default function AdminServicesPage() {
  const { services, addService, updateService, deleteService } = useBarbershop();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Service | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("30");
  const [priceReais, setPriceReais] = useState("50");

  function openCreate() {
    setEditing(null);
    setName("");
    setDescription("");
    setDurationMinutes("30");
    setPriceReais("50");
    setModalOpen(true);
  }

  function openEdit(service: Service) {
    setEditing(service);
    setName(service.name);
    setDescription(service.description);
    setDurationMinutes(String(service.durationMinutes));
    setPriceReais(String(service.priceCents / 100));
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const duration = Math.max(5, Number(durationMinutes) || 30);
    const priceCents = Math.max(0, Math.round((Number(priceReais) || 0) * 100));

    if (!name.trim()) return;

    if (editing) {
      updateService(editing.id, {
        name: name.trim(),
        description: description.trim(),
        durationMinutes: duration,
        priceCents,
      });
    } else {
      addService({
        name: name.trim(),
        description: description.trim(),
        durationMinutes: duration,
        priceCents,
        active: true,
      });
    }

    setModalOpen(false);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-400">
            Catálogo
          </p>
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">
            Serviços
          </h1>
        </div>

        <Button size="md" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Novo serviço
        </Button>
      </div>

      <div className="space-y-3">
        {services.map((service) => (
          <div
            key={service.id}
            className="rounded-2xl border border-border-subtle bg-surface p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-foreground">
                    {service.name}
                  </h2>
                  {!service.active && (
                    <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                      Inativo
                    </span>
                  )}
                </div>
                {service.description && (
                  <p className="mt-1 text-xs text-zinc-400">
                    {service.description}
                  </p>
                )}
                <p className="mt-2 text-sm font-semibold text-gold-400">
                  {formatCurrencyBRL(service.priceCents)}{" "}
                  <span className="font-normal text-zinc-400">
                    · {formatDuration(service.durationMinutes)}
                  </span>
                </p>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={service.active}
                  onChange={(e) =>
                    updateService(service.id, { active: e.target.checked })
                  }
                  className="h-4 w-4 accent-gold-500"
                />
                Ativo
              </label>
            </div>

            <div className="mt-3 flex gap-2 border-t border-border-subtle pt-3">
              <button
                type="button"
                onClick={() => openEdit(service)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border-subtle bg-background px-3 text-xs font-medium text-zinc-200 hover:border-gold-500/40 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-gold-400" />
                Editar
              </button>
              <button
                type="button"
                onClick={() => deleteService(service.id)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-crimson-700/50 bg-crimson-900/30 px-3 text-xs font-medium text-red-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Editar serviço" : "Novo serviço"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Nome do serviço
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Corte + Barba"
              className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Descrição curta
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Acabamento na navalha e toalha quente"
              className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Duração (min)
              </label>
              <input
                type="number"
                min={5}
                step={5}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Valor (R$)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                required
                value={priceReais}
                onChange={(e) => setPriceReais(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>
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
            <Button type="submit" size="md" fullWidth>
              Salvar
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
