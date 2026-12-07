"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Camera,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Trash2,
  User,
  X,
} from "lucide-react";
import { BarberAvatar } from "@/components/brand/BarberAvatar";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useBarbershop } from "@/context/BarbershopContext";
import { getInitials } from "@/lib/formatters";
import { resizeImageToDataUrl } from "@/lib/image-resize";
import { getSupabaseClient, supabaseConfig } from "@/lib/supabase/client";
import type { Barber } from "@/types/database";

interface BarberAccessAccount {
  userId: string;
  username: string;
  email: string;
  label: string;
  createdAt: string;
}

function suggestUsername(rawName: string): string {
  return rawName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9._-]/g, "");
}

async function getAccessToken(): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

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

  // Dados de login opcional direto no cadastro de barbeiro
  const [enableLogin, setEnableLogin] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [savingBarber, setSavingBarber] = useState(false);

  // Lista de acessos cadastrados
  const [accounts, setAccounts] = useState<BarberAccessAccount[]>([]);
  const [accessConfigured, setAccessConfigured] = useState(true);
  const [accessMessage, setAccessMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Modal dedicado para criar acesso ou trocar senha rapidamente
  const [accessModalOpen, setAccessModalOpen] = useState(false);
  const [accessLabel, setAccessLabel] = useState("");
  const [accessUsername, setAccessUsername] = useState("");
  const [accessPassword, setAccessPassword] = useState("");
  const [accessSaving, setAccessSaving] = useState(false);
  const [accessFormError, setAccessFormError] = useState("");
  const [editingExistingAccount, setEditingExistingAccount] = useState(false);

  const loadAccessAccounts = useCallback(async () => {
    if (!supabaseConfig.isConfigured) return;
    const token = await getAccessToken();
    if (!token) return;

    try {
      const res = await fetch("/api/admin/barbers/access", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        configured?: boolean;
        accounts?: BarberAccessAccount[];
      };
      if (res.ok && data.ok) {
        setAccessConfigured(Boolean(data.configured));
        setAccounts(data.accounts ?? []);
      }
    } catch {
      // Ignora erro transitório de rede
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAccessAccounts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAccessAccounts]);

  function openCreate() {
    setEditing(null);
    setName("");
    setRole("Barbeiro");
    setSpecialty("");
    setAvatarUrl(undefined);
    setPhotoError("");
    setEnableLogin(false);
    setLoginUsername("");
    setLoginPassword("");
    setAccessMessage(null);
    setModalOpen(true);
  }

  function openEdit(barber: Barber) {
    setEditing(barber);
    setName(barber.name);
    setRole(barber.role);
    setSpecialty(barber.specialty);
    setAvatarUrl(barber.avatarUrl);
    setPhotoError("");
    setEnableLogin(false);
    setLoginUsername(suggestUsername(barber.name));
    setLoginPassword("");
    setAccessMessage(null);
    setModalOpen(true);
  }

  function openNewAccessModal(presetName = "") {
    setEditingExistingAccount(false);
    setAccessLabel(presetName);
    setAccessUsername(suggestUsername(presetName));
    setAccessPassword("");
    setAccessFormError("");
    setAccessModalOpen(true);
  }

  function openEditPasswordModal(acc: BarberAccessAccount) {
    setEditingExistingAccount(true);
    setAccessLabel(acc.label);
    setAccessUsername(acc.username);
    setAccessPassword("");
    setAccessFormError("");
    setAccessModalOpen(true);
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

  async function saveBarberAccess(params: {
    username: string;
    password: string;
    label: string;
  }): Promise<{ ok: boolean; message?: string }> {
    const token = await getAccessToken();
    if (!token) {
      return {
        ok: false,
        message: "Sessão expirada. Entre novamente como Felipe.",
      };
    }

    const res = await fetch("/api/admin/barbers/access", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      message?: string;
      account?: BarberAccessAccount;
    };

    if (!res.ok || !data.ok) {
      return {
        ok: false,
        message: data.message ?? "Não foi possível salvar o acesso.",
      };
    }

    await loadAccessAccounts();
    return { ok: true };
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanName = name.trim();

    if (enableLogin) {
      const candidateUser = suggestUsername(loginUsername || cleanName);
      if (candidateUser.length < 3) {
        setAccessMessage({
          type: "error",
          text: "Informe um usuário de acesso com pelo menos 3 caracteres.",
        });
        return;
      }
      if (loginPassword.trim().length < 6) {
        setAccessMessage({
          type: "error",
          text: "Informe uma senha com pelo menos 6 caracteres para liberar o acesso.",
        });
        return;
      }
    }

    setSavingBarber(true);

    if (editing) {
      updateBarber(editing.id, {
        name: cleanName,
        role: role.trim() || "Barbeiro",
        specialty: specialty.trim(),
        avatarUrl,
      });
    } else {
      addBarber({
        name: cleanName,
        role: role.trim() || "Barbeiro",
        specialty: specialty.trim(),
        active: true,
        avatarUrl,
      });
    }

    if (enableLogin && supabaseConfig.isConfigured) {
      const targetUser = suggestUsername(loginUsername || cleanName);
      const res = await saveBarberAccess({
        username: targetUser,
        password: loginPassword.trim(),
        label: cleanName,
      });
      setSavingBarber(false);

      if (!res.ok) {
        setAccessMessage({
          type: "error",
          text:
            res.message ??
            "Barbeiro salvo, mas não foi possível criar o login.",
        });
        setModalOpen(false);
        return;
      }

      setAccessMessage({
        type: "success",
        text: `Barbeiro salvo! Ele já pode entrar digitando o usuário "${targetUser}".`,
      });
    } else {
      setSavingBarber(false);
    }

    setModalOpen(false);
  }

  async function handleSaveAccessModal(e: React.FormEvent) {
    e.preventDefault();
    const targetUser = suggestUsername(accessUsername);
    if (targetUser.length < 3) {
      setAccessFormError("Informe um usuário com pelo menos 3 caracteres.");
      return;
    }
    if (accessPassword.trim().length < 6) {
      setAccessFormError("A senha precisa ter no mínimo 6 caracteres.");
      return;
    }

    setAccessFormError("");
    setAccessSaving(true);
    const res = await saveBarberAccess({
      username: targetUser,
      password: accessPassword.trim(),
      label: accessLabel.trim() || targetUser,
    });
    setAccessSaving(false);

    if (!res.ok) {
      setAccessFormError(res.message ?? "Erro ao salvar acesso.");
      return;
    }

    setAccessModalOpen(false);
    setAccessMessage({
      type: "success",
      text: editingExistingAccount
        ? `Senha atualizada para o usuário "${targetUser}".`
        : `Acesso liberado! O barbeiro já pode entrar com "${targetUser}".`,
    });
  }

  async function handleRevokeAccess(acc: BarberAccessAccount) {
    const token = await getAccessToken();
    if (!token) return;

    const res = await fetch("/api/admin/barbers/access", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ userId: acc.userId }),
    });
    if (res.ok) {
      setAccessMessage({
        type: "success",
        text: `Acesso de "${acc.username}" removido.`,
      });
      await loadAccessAccounts();
    }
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

      {accessMessage && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs ${
            accessMessage.type === "success"
              ? "border-emerald-500/45 bg-emerald-500/10 text-emerald-200"
              : "border-crimson-700/60 bg-crimson-900/40 text-red-200"
          }`}
        >
          <span>{accessMessage.text}</span>
          <button
            type="button"
            onClick={() => setAccessMessage(null)}
            aria-label="Fechar mensagem"
            className="shrink-0 opacity-75 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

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

            <div className="mt-3 flex flex-wrap gap-2 border-t border-border-subtle pt-3">
              <button
                type="button"
                onClick={() => openEdit(barber)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-border-subtle bg-background px-3 text-xs font-medium text-zinc-200 hover:border-gold-500/40 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5 text-gold-400" />
                Editar / Foto
              </button>
              {supabaseConfig.isConfigured &&
                accessConfigured &&
                barber.name.trim().toLowerCase() !== "felipe" && (
                  <button
                    type="button"
                    onClick={() => openNewAccessModal(barber.name)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-gold-500/40 bg-gold-500/10 px-3 text-xs font-medium text-gold-400 hover:bg-gold-500/20 cursor-pointer"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Criar login
                  </button>
                )}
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

      {/* Logins de acesso para barbeiros direto pelo painel */}
      {supabaseConfig.isConfigured && (
        <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Acessos ao painel (sem faturamento)
              </h2>
              <p className="text-xs text-zinc-400">
                Barbeiros cadastrados aqui acessam apenas agendamentos e
                histórico.
              </p>
            </div>

            {accessConfigured && (
              <button
                type="button"
                onClick={() => openNewAccessModal()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-gold-500/50 bg-gold-500/10 px-3 text-xs font-semibold text-gold-400 hover:bg-gold-500/20 cursor-pointer"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Novo login
              </button>
            )}
          </div>

          {!accessConfigured ? (
            <p className="rounded-xl border border-gold-500/30 bg-gold-500/5 p-3 text-xs leading-relaxed text-zinc-300">
              Para liberar criação automática de logins direto por aqui (sem
              precisar abrir o Supabase a cada barbeiro), adicione apenas uma vez
              a variável{" "}
              <code className="text-gold-400">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
              na Vercel e faça um <strong>Redeploy</strong>.
            </p>
          ) : accounts.length === 0 ? (
            <p className="rounded-xl border border-border-subtle bg-background p-3.5 text-xs text-zinc-400">
              Nenhum outro barbeiro com login cadastrado ainda.
            </p>
          ) : (
            <div className="space-y-2">
              {accounts.map((acc) => (
                <div
                  key={acc.userId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-background px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {acc.label}
                    </p>
                    <p className="text-xs text-zinc-400">
                      Usuário no login:{" "}
                      <strong className="text-gold-400">{acc.username}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditPasswordModal(acc)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 text-xs font-medium text-zinc-200 hover:border-gold-500/40 cursor-pointer"
                    >
                      <KeyRound className="h-3 w-3 text-gold-400" />
                      Trocar senha
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRevokeAccess(acc)}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-crimson-700/50 bg-crimson-900/30 px-2.5 text-xs font-medium text-red-200 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      Revogar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modal cadastrar / editar barbeiro */}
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
              placeholder="Ex.: João"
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

          {supabaseConfig.isConfigured && accessConfigured && (
            <div className="space-y-3 rounded-2xl border border-border-subtle bg-background/70 p-3.5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableLogin}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setEnableLogin(checked);
                    if (checked && !loginUsername && name) {
                      setLoginUsername(suggestUsername(name));
                    }
                  }}
                  className="h-4 w-4 accent-gold-500"
                />
                Criar login de acesso para este barbeiro
              </label>

              {enableLogin && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Usuário (sem espaços)
                    </label>
                    <input
                      type="text"
                      value={loginUsername}
                      onChange={(e) =>
                        setLoginUsername(suggestUsername(e.target.value))
                      }
                      placeholder="Ex.: joao"
                      className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-zinc-400">
                      Senha (mín. 6 dígitos)
                    </label>
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••"
                      className="min-h-[42px] w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm text-foreground focus:border-gold-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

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
              disabled={processingPhoto || savingBarber}
            >
              {savingBarber ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal dedicado para criar acesso / trocar senha */}
      <Modal
        open={accessModalOpen}
        onClose={() => setAccessModalOpen(false)}
        title={
          editingExistingAccount
            ? "Alterar senha do barbeiro"
            : "Novo login de barbeiro"
        }
      >
        <form onSubmit={handleSaveAccessModal} className="space-y-4">
          {!editingExistingAccount && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Nome do barbeiro
              </label>
              <input
                type="text"
                required
                value={accessLabel}
                onChange={(e) => {
                  const v = e.target.value;
                  setAccessLabel(v);
                  if (!accessUsername || accessUsername === suggestUsername(accessLabel)) {
                    setAccessUsername(suggestUsername(v));
                  }
                }}
                placeholder="Ex.: João"
                className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background px-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Usuário de acesso
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                required
                disabled={editingExistingAccount}
                value={accessUsername}
                onChange={(e) =>
                  setAccessUsername(suggestUsername(e.target.value))
                }
                placeholder="joao"
                className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none disabled:opacity-60"
              />
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">
              No login do site ele digita apenas{" "}
              <strong className="text-zinc-300">
                {accessUsername || "joao"}
              </strong>
              .
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              {editingExistingAccount
                ? "Nova senha (mín. 6 caracteres)"
                : "Senha de acesso (mín. 6 caracteres)"}
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="password"
                required
                minLength={6}
                value={accessPassword}
                onChange={(e) => setAccessPassword(e.target.value)}
                placeholder="••••••"
                className="min-h-[46px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          {accessFormError && (
            <p className="rounded-xl border border-crimson-700/60 bg-crimson-900/40 px-3 py-2 text-xs text-red-200">
              {accessFormError}
            </p>
          )}

          <div className="flex gap-2 pt-2">
            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setAccessModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              size="md"
              fullWidth
              disabled={accessSaving}
            >
              {accessSaving ? "Salvando..." : "Salvar acesso"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
