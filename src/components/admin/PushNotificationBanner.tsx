"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase/client";

type PushState =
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

export function PushNotificationBanner() {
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

  async function handleEnable() {
    setFeedback(null);
    const supabase = getSupabaseClient();
    if (!supabase || !vapidPublicKey) return;

    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState(permission === "denied" ? "denied" : "idle");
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
          "Tabela push_subscriptions pendente no Supabase. Execute a atualização SQL."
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
  }

  async function handleDisable() {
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
    } finally {
      setBusy(false);
    }
  }

  async function handleTest() {
    setFeedback(null);
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;

      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const body = (await res.json()) as { ok?: boolean; message?: string };
      if (res.ok && body.ok) {
        setFeedback("Notificação de teste enviada!");
      } else {
        setFeedback(body.message ?? "Não foi possível enviar o teste.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (pushState === "checking" || pushState === "unconfigured") {
    return null;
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
            onClick={handleTest}
            className="min-h-[34px] rounded-lg border border-gold-500/40 bg-background px-3 text-xs font-semibold text-gold-400 hover:bg-gold-500/10 cursor-pointer disabled:opacity-50"
          >
            Testar
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleDisable}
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
            {feedback ?? "Receba um aviso neste celular sempre que alguém agendar."}
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={handleEnable}
        className="min-h-[40px] shrink-0 rounded-xl bg-gold-500 px-4 text-xs font-bold text-background hover:bg-gold-400 cursor-pointer disabled:opacity-50"
      >
        {busy ? "Ativando..." : "Ativar neste celular"}
      </button>
    </div>
  );
}
