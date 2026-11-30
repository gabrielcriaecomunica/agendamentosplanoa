import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails } from "web-push";

interface SubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function POST(request: Request) {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  const vapidPublicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
  const vapidPrivateKey = (process.env.VAPID_PRIVATE_KEY ?? "").trim();

  if (!supabaseUrl || !supabaseAnonKey || !vapidPublicKey || !vapidPrivateKey) {
    return NextResponse.json(
      { ok: false, message: "Chaves VAPID não configuradas no servidor." },
      { status: 400 }
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return NextResponse.json(
      {
        ok: false,
        message: "Sessão não encontrada. Saia e entre novamente no painel.",
      },
      { status: 401 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  const { data: userData, error: userError } =
    await supabase.auth.getUser(token);
  if (userError || !userData.user) {
    return NextResponse.json(
      {
        ok: false,
        message: "Sessão expirada. Saia e entre novamente no painel.",
      },
      { status: 401 }
    );
  }

  const { data: subs, error } = await supabase
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .eq("user_id", userData.user.id);

  if (error) {
    return NextResponse.json(
      {
        ok: false,
        message: `Erro ao consultar aparelhos: ${error.message}`,
      },
      { status: 500 }
    );
  }

  if (!subs || subs.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Nenhum aparelho salvo no banco. Toque em Desativar e depois Ativar novamente.",
      },
      { status: 404 }
    );
  }

  try {
    setVapidDetails(
      "mailto:contato@barbeariaplanoa.com.br",
      vapidPublicKey,
      vapidPrivateKey
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Chave VAPID inválida.";
    return NextResponse.json(
      { ok: false, message: `Erro na configuração VAPID: ${msg}` },
      { status: 500 }
    );
  }

  const payload = JSON.stringify({
    title: "Teste de notificação — Plano A",
    body: "Tudo certo! Você receberá avisos aqui a cada novo agendamento.",
    url: "/admin",
    tag: "planoa-test",
  });

  let sent = 0;
  let lastErrorMsg = "";

  for (const sub of subs as SubscriptionRow[]) {
    try {
      await sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        payload
      );
      sent += 1;
    } catch (err: unknown) {
      const statusCode =
        typeof err === "object" && err !== null && "statusCode" in err
          ? (err as { statusCode?: number }).statusCode
          : undefined;

      if (statusCode === 404 || statusCode === 410) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", sub.endpoint);
        lastErrorMsg =
          "Inscrição antiga expirada e removida. Toque em Ativar novamente.";
      } else {
        lastErrorMsg =
          err instanceof Error
            ? err.message
            : `Falha no serviço push (status ${statusCode ?? "desconhecido"}).`;
      }
    }
  }

  if (sent === 0) {
    return NextResponse.json(
      {
        ok: false,
        message:
          lastErrorMsg || "Não foi possível entregar a notificação ao aparelho.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true, sent });
}
