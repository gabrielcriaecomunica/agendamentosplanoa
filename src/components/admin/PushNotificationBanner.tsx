"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { getSupabaseClient } from "@/lib/supabase/client";

export type PushState =
  | "checking"
  | "unsupported"
  | "unconfigured"
  | "denied"
  | "idle"
  | "enabled";

interface PushSnapshot {
  pushState: PushState;
  busy: boolean;
  feedback: string | null;
}

const SERVER_PUSH_SNAPSHOT: PushSnapshot = {
  pushState: "checking",
  busy: false,
  feedback: null,
};

let pushSnapshot: PushSnapshot = { ...SERVER_PUSH_SNAPSHOT };
const pushListeners = new Set<() => void>();
let initialized = false;

function setPushSnapshot(patch: Partial<PushSnapshot>) {
  pushSnapshot = { ...pushSnapshot, ...patch };
  for (const listener of pushListeners) {
    listener();
  }
}

function subscribePush(cb: () => void): () => void {
  pushListeners.add(cb);
  return () => {
    pushListeners.delete(cb);
  };
}

function getClientPushSnapshot(): PushSnapshot {
  return pushSnapshot;
}

function getServerPushSnapshot(): PushSnapshot {
  return SERVER_PUSH_SNAPSHOT;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function saveSubscriptionToSupabase(
  endpoint: string,
  p256dh: string,
  auth: string
): Promise<{ ok: boolean; errorMessage?: string }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: false, errorMessage: "Supabase não configurado." };
  }

  const { data: refreshed } = await supabase.auth.refreshSession();
  let userId = refreshed.session?.user?.id;
  if (!userId) {
    const { data: sessionData } = await supabase.auth.getSession();
    userId = sessionData.session?.user?.id;
  }

  if (!userId) {
    return {
      ok: false,
      errorMessage: "Sessão expirada. Saia e entre novamente no painel.",
    };
  }

  // Usa DELETE + INSERT para não depender de privilégio UPDATE em ON CONFLICT
  await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint);

  const { error } = await supabase.from("push_subscriptions").insert({
    id: `sub-${Date.now()}`,
    user_id: userId,
    endpoint,
    p256dh,
    auth,
    user_agent: navigator.userAgent.slice(0, 180),
  });

  if (error) {
    return { ok: false, errorMessage: error.message };
  }

  return { ok: true };
}

async function inspectPushStatus() {
  const vapidPublicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
  if (!vapidPublicKey) {
    setPushSnapshot({ pushState: "unconfigured" });
    return;
  }

  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    setPushSnapshot({ pushState: "unsupported" });
    return;
  }

  if (Notification.permission === "denied") {
    setPushSnapshot({ pushState: "denied" });
    return;
  }

  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    const existing = await reg.pushManager.getSubscription();
    if (!existing) {
      setPushSnapshot({ pushState: "idle" });
      return;
    }

    // Só marca como ativo se o registro existir no Supabase também
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("push_subscriptions")
        .select("id")
        .eq("endpoint", existing.endpoint)
        .maybeSingle();

      if (data?.id) {
        setPushSnapshot({ pushState: "enabled" });
        return;
      }

      const json = existing.toJSON();
      const p256dh = json.keys?.p256dh ?? "";
      const auth = json.keys?.auth ?? "";
      if (p256dh && auth) {
        const saved = await saveSubscriptionToSupabase(
          existing.endpoint,
          p256dh,
          auth
        );
        if (saved.ok) {
          setPushSnapshot({ pushState: "enabled" });
          return;
        }
      }
    }

    setPushSnapshot({ pushState: "idle" });
  } catch {
    setPushSnapshot({ pushState: "unsupported" });
  }
}

export function usePushNotifications() {
  const vapidPublicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
  const snapshot = useSyncExternalStore(
    subscribePush,
    getClientPushSnapshot,
    getServerPushSnapshot
  );

  useEffect(() => {
    if (!initialized) {
      initialized = true;
      void inspectPushStatus();
    }
  }, []);

  const enable = useCallback(async () => {
    setPushSnapshot({ feedback: null });
    if (!vapidPublicKey) {
      setPushSnapshot({
        feedback: "Chaves VAPID ainda não configuradas na Vercel.",
      });
      return;
    }

    setPushSnapshot({ busy: true });
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushSnapshot({
          pushState: permission === "denied" ? "denied" : "idle",
          feedback: "Permissão de notificação não concedida.",
        });
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            vapidPublicKey
          ) as BufferSource,
        });
      }

      const json = subscription.toJSON();
      const p256dh = json.keys?.p256dh ?? "";
      const auth = json.keys?.auth ?? "";

      if (!json.endpoint || !p256dh || !auth) {
        setPushSnapshot({
          feedback: "Não foi possível obter os dados de notificação do aparelho.",
        });
        return;
      }

      const saved = await saveSubscriptionToSupabase(
        json.endpoint,
        p256dh,
        auth
      );

      if (!saved.ok) {
        setPushSnapshot({
          pushState: "idle",
          feedback:
            saved.errorMessage ?? "Não foi possível salvar no Supabase.",
        });
      } else {
        setPushSnapshot({
          pushState: "enabled",
          feedback: "Notificações ativadas neste aparelho!",
        });
      }
    } catch {
      setPushSnapshot({
        feedback: "Erro ao ativar notificações neste navegador.",
      });
    } finally {
      setPushSnapshot({ busy: false });
    }
  }, [vapidPublicKey]);

  const disable = useCallback(async () => {
    setPushSnapshot({ feedback: null, busy: true });
    const supabase = getSupabaseClient();
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const subscription = await reg?.pushManager.getSubscription();
      if (subscription) {
        const endpoint = subscription.endpoint;
        await subscription.unsubscribe();
        if (supabase) {
          await supabase
            .from("push_subscriptions")
            .delete()
            .eq("endpoint", endpoint);
        }
      }
      setPushSnapshot({
        pushState: "idle",
        feedback: "Notificações desativadas neste aparelho.",
      });
    } finally {
      setPushSnapshot({ busy: false });
    }
  }, []);

  const sendTest = useCallback(async () => {
    setPushSnapshot({ feedback: null, busy: true });
    const supabase = getSupabaseClient();
    if (!supabase) {
      setPushSnapshot({ busy: false });
      return;
    }

    try {
      const { data: refreshed } = await supabase.auth.refreshSession();
      let token = refreshed.session?.access_token;
      if (!token) {
        const { data } = await supabase.auth.getSession();
        token = data.session?.access_token;
      }
      if (!token) {
        setPushSnapshot({
          feedback: "Sessão expirada. Saia e entre novamente no painel.",
        });
        return;
      }

      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
      };
      if (res.ok && body.ok) {
        setPushSnapshot({ feedback: "Notificação de teste enviada!" });
      } else {
        setPushSnapshot({
          feedback: body.message ?? "Não foi possível enviar o teste.",
        });
      }
    } catch {
      setPushSnapshot({ feedback: "Erro de conexão ao enviar o teste." });
    } finally {
      setPushSnapshot({ busy: false });
    }
  }, []);

  return {
    pushState: snapshot.pushState,
    busy: snapshot.busy,
    feedback: snapshot.feedback,
    enable,
    disable,
    sendTest,
  };
}

export function PushNotificationBanner() {
  const { pushState, busy, feedback, enable, disable, sendTest } =
    usePushNotifications();

  if (pushState === "checking") {
    return null;
  }

  if (pushState === "unconfigured") {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-gold-500/35 bg-surface px-4 py-3 text-xs text-zinc-300">
        <Bell className="h-4 w-4 shrink-0 text-gold-400" />
        <span>
          Adicione <code className="text-gold-400">NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> e{" "}
          <code className="text-gold-400">VAPID_PRIVATE_KEY</code> na Vercel e
          faça <strong>Redeploy</strong> para ativar no celular.
        </span>
      </div>
    );
  }

  if (pushState === "unsupported") {
    return (
      <div className="rounded-2xl border border-border-subtle bg-surface px-4 py-3 text-xs text-zinc-400">
        Para receber notificações no iPhone, abra o aplicativo pelo ícone salvo
        na <strong className="text-zinc-200">Tela de Início</strong> (Safari).
      </div>
    );
  }

  if (pushState === "denied") {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-crimson-700/50 bg-crimson-900/30 px-4 py-3 text-xs text-red-200">
        <BellOff className="h-4 w-4 shrink-0" />
        <span>
          Notificações bloqueadas neste navegador. Libere nas permissões do site
          para receber avisos de novos agendamentos.
        </span>
      </div>
    );
  }

  if (pushState === "enabled") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-500/35 bg-surface px-4 py-3">
        <div className="flex items-center gap-2.5 text-xs">
          <BellRing className="h-4 w-4 shrink-0 text-gold-400" />
          <div>
            <p className="font-semibold text-foreground">
              Alertas ativos neste aparelho
            </p>
            {feedback && <p className="text-gold-400">{feedback}</p>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={sendTest}
            className="min-h-[34px] rounded-lg border border-gold-500/40 bg-background px-3 text-xs font-semibold text-gold-400 hover:bg-gold-500/10 cursor-pointer disabled:opacity-50"
          >
            Testar
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={disable}
            className="min-h-[34px] rounded-lg border border-border-subtle bg-background px-3 text-xs font-medium text-zinc-400 hover:text-zinc-200 cursor-pointer disabled:opacity-50"
          >
            Desativar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface px-4 py-3.5">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-900 border border-navy-800 text-gold-400">
          <Bell className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            Notificações de novos agendamentos
          </p>
          <p className="text-xs text-zinc-400 break-words">
            {feedback ??
              "Receba um aviso neste celular sempre que alguém agendar."}
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={enable}
        className="min-h-[40px] w-full sm:w-auto shrink-0 rounded-xl bg-gold-500 px-4 text-xs font-bold text-background hover:bg-gold-400 cursor-pointer disabled:opacity-50"
      >
        {busy ? "Ativando..." : "Ativar neste celular"}
      </button>
    </div>
  );
}

export function PushNotificationMenuButton({
  variant = "mobile-top",
}: {
  variant?: "mobile-top" | "sidebar";
}) {
  const { pushState, busy, feedback, enable, disable, sendTest } =
    usePushNotifications();
  const [open, setOpen] = useState(false);

  const isEnabled = pushState === "enabled";

  return (
    <>
      {variant === "mobile-top" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Notificações"
          className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border px-2 text-xs font-semibold cursor-pointer ${
            isEnabled
              ? "border-gold-500/50 bg-gold-500/15 text-gold-400"
              : "border-border-subtle bg-surface text-zinc-200 hover:border-gold-500/40"
          }`}
        >
          {isEnabled ? (
            <BellRing className="h-3.5 w-3.5 text-gold-400" />
          ) : (
            <Bell className="h-3.5 w-3.5 text-gold-400" />
          )}
          <span>{isEnabled ? "Ativo" : "Alertas"}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/5 cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            {isEnabled ? (
              <BellRing className="h-4 w-4 text-gold-400" />
            ) : (
              <Bell className="h-4 w-4 text-gold-400" />
            )}
            Notificações
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              isEnabled
                ? "bg-emerald-950/70 text-emerald-300"
                : "bg-zinc-800 text-zinc-400"
            }`}
          >
            {isEnabled ? "Ativo" : "Off"}
          </span>
        </button>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Notificações no aparelho"
      >
        <div className="space-y-4">
          <p className="text-sm text-zinc-300">
            Receba um alerta automático neste aparelho sempre que um cliente
            realizar um novo agendamento.
          </p>

          {pushState === "unconfigured" && (
            <p className="rounded-xl border border-gold-500/40 bg-gold-500/10 p-3 text-xs leading-relaxed text-gold-400">
              Para funcionar em produção, adicione as chaves{" "}
              <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> e{" "}
              <code>VAPID_PRIVATE_KEY</code> na Vercel e faça{" "}
              <strong>Redeploy</strong>.
            </p>
          )}

          {pushState === "unsupported" && (
            <p className="rounded-xl border border-border-subtle bg-background p-3 text-xs text-zinc-300">
              No iPhone, abra o app pelo ícone salvo na{" "}
              <strong>Tela de Início</strong> (via Safari) para ativar
              notificações push.
            </p>
          )}

          {pushState === "denied" && (
            <p className="rounded-xl border border-crimson-700/60 bg-crimson-900/40 p-3 text-xs text-red-200">
              As notificações estão bloqueadas nas permissões deste navegador.
              Ative nas configurações do site e tente novamente.
            </p>
          )}

          {feedback && (
            <p className="rounded-xl border border-gold-500/35 bg-background px-3 py-2 text-xs text-gold-400">
              {feedback}
            </p>
          )}

          <div className="space-y-2.5">
            {isEnabled ? (
              <>
                <Button
                  size="lg"
                  fullWidth
                  disabled={busy}
                  onClick={sendTest}
                >
                  <BellRing className="h-4 w-4" />
                  {busy ? "Enviando..." : "Enviar notificação de teste"}
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  fullWidth
                  disabled={busy}
                  onClick={disable}
                >
                  <BellOff className="h-4 w-4" />
                  Desativar neste aparelho
                </Button>
              </>
            ) : (
              <Button
                size="lg"
                fullWidth
                disabled={
                  busy ||
                  pushState === "unconfigured" ||
                  pushState === "unsupported" ||
                  pushState === "denied"
                }
                onClick={enable}
              >
                <Bell className="h-4 w-4" />
                {busy ? "Ativando..." : "Ativar notificações neste aparelho"}
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
