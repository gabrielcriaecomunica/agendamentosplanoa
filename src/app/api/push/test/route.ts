import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails } from "web-push";

interface SubscriptionRow {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY ?? "";

  if (!supabaseUrl || !supabaseAnonKey || !vapidPublicKey || !vapidPrivateKey) {
    return NextResponse.json(
      { ok: false, message: "Chaves VAPID não configuradas no servidor." },
      { status: 400 }
    );
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });

  const { data: userData } = await supabase.auth.getUser(token);
  if (!userData.user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const { data: subs, error } = await supabase
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .eq("user_id", userData.user.id);

  if (error || !subs || subs.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        message: "Nenhum aparelho registrado para este administrador.",
      },
      { status: 404 }
    );
  }

  setVapidDetails(
    "mailto:contato@barbeariaplanoa.com.br",
    vapidPublicKey,
    vapidPrivateKey
  );

  const payload = JSON.stringify({
    title: "Teste de notificação — Plano A",
    body: "Tudo certo! Você receberá avisos aqui a cada novo agendamento.",
    url: "/admin",
    tag: "planoa-test",
  });

  let sent = 0;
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
    } catch {
      // Ignora falha pontual de entrega
    }
  }

  return NextResponse.json({ ok: true, sent });
}
