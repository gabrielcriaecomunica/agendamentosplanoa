"use client";

import { useCallback, useEffect, useState } from "react";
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

export function usePushNotifications() {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
  const [pushState, setPushState] = useState<PushState>("checking");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function inspect() {
      if (!vapidPublicKey) {
        if (active) setPushState("unconfigured");
        return;
      }

      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        if (active) setPushState("unsupported");
        return;
      }

      if (Notification.permission === "denied") {
        if (active) setPushState("denied");
        return;
      }

      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const existing = await reg.pushManager.getSubscription();
        if (active) {
          setPushState(existing ? "enabled" : "idle");
        }
      } catch {
        if (active) setPushState("unsupported");
      }
    }

    void inspect();
    return () => {
      active = false;
    };
  }, [vapidPublicKey]);

  const enable = useCallback(async () => {
    setFeedback(null);
    const supabase = getSupabaseClient();
    if (!supabase || !vapidPublicKey) {
      setFeedback("Chaves VAPID ainda não configuradas na Vercel.");
      return;
    }

    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState(permission === "denied" ? "denied" : "idle");
        setFeedback("Permissão de notificação não concedida.");
        setBusy(false);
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

      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId || !json.endpoint || !p256dh || !auth) {
        setFeedback("Não foi possível registrar este aparelho.");
        setBusy(false);
        return;
      }

      const { error } = await supabase.from("push_subscriptions").upsert(
        {
          id: `sub-${Date.now()}`,
          user_id: userId,
          endpoint: json.endpoint,
          p256dh,
          auth,
          user_agent: navigator.userAgent.slice(0, 180),
        },
        { onConflict: "endpoint" }
      );

      if (error) {
        setFeedback(
          "Execute o SQL da tabela push_subscriptions no Supabase para salvar este aparelho."
        );
      } else {
        setPushState("enabled");
        setFeedback("Notificações ativadas neste aparelho.");
      }
    } catch {
      setFeedback("Erro ao ativar notificações neste navegador.");
    } finally {
      setBusy(false);
    }
  }, [vapidPublicKey]);

  const disable = useCallback(async () => {
    setFeedback(null);
    const supabase = getSupabaseClient();
    setBusy(true);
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
      setPushState("idle");
      setFeedback("Notificações desativadas neste aparelho.");
    } finally {
      setBusy(false);
    }
  }, []);

  const sendTest = useCallback(async () => {
    setFeedback(null);
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setBusy(true);
    try {
      // Atualiza sessão caso o token JWT tenha expirado enquanto o app ficou em segundo plano
      const { data: refreshed } = await supabase.auth.refreshSession();
      let token = refreshed.session?.access_token;
      if (!token) {
        const { data } = await supabase.auth.getSession();
        token = data.session?.access_token;
      }
      if (!token) {
        setFeedback("Sessão expirada. Saia e entre novamente no painel.");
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
        setFeedback("Notificação de teste enviada!");
      } else {
        setFeedback(body.message ?? "Não foi possível enviar o teste.");
      }
    } catch {
      setFeedback("Erro de conexão ao enviar o teste.");
    } finally {
      setBusy(false);
    }
  }, []);

  return { pushState, busy, feedback, enable, disable, sendTest };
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
          Notificações prontas no código: adicione{" "}
          <code className="text-gold-400">NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> e{" "}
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
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-900 border border-navy-800 text-gold-400">
          <Bell className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">
            Notificações de novos agendamentos
          </p>
          <p className="text-xs text-zinc-400">
            {feedback ??
              "Receba um aviso neste celular sempre que alguém agendar."}
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={enable}
        className="min-h-[40px] shrink-0 rounded-xl bg-gold-500 px-4 text-xs font-bold text-background hover:bg-gold-400 cursor-pointer disabled:opacity-50"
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
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer ${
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
