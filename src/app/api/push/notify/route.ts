import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails } from "web-push";

interface PushTargetRow {
  endpoint: string;
  p256dh: string;
  auth: string;
  client_name: string;
  date: string;
  start_time: string;
  service_name: string;
}

function formatDateBR(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export async function POST(request: Request) {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
  const vapidPublicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
  const vapidPrivateKey = (process.env.VAPID_PRIVATE_KEY ?? "").trim();

  if (!supabaseUrl || !supabaseAnonKey || !vapidPublicKey || !vapidPrivateKey) {
    return NextResponse.json(
      { ok: false, reason: "push_not_configured" },
      { status: 200 }
    );
  }

  let appointmentId = "";
  try {
    const body = (await request.json()) as { appointmentId?: string };
    appointmentId = body.appointmentId?.trim() ?? "";
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  if (!appointmentId) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);
  const { data, error } = await supabase.rpc(
    "get_push_targets_for_new_appointment",
    {
      p_dispatch_secret: vapidPrivateKey,
      p_appointment_id: appointmentId,
    }
  );

  if (error || !Array.isArray(data) || data.length === 0) {
    return NextResponse.json({ ok: true, sent: 0 });
  }

  setVapidDetails(
    "mailto:contato@barbeariaplanoa.com.br",
    vapidPublicKey,
    vapidPrivateKey
  );

  const targets = data as PushTargetRow[];
  const first = targets[0];
  const notificationPayload = JSON.stringify({
    title: "Novo agendamento — Plano A",
    body: `${first.client_name} · ${first.service_name} (${formatDateBR(
      first.date
    )} às ${first.start_time})`,
    url: "/admin",
    tag: `planoa-${appointmentId}`,
  });

  let sent = 0;

  await Promise.all(
    targets.map(async (target) => {
      try {
        await sendNotification(
          {
            endpoint: target.endpoint,
            keys: {
              p256dh: target.p256dh,
              auth: target.auth,
            },
          },
          notificationPayload
        );
        sent += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? (err as { statusCode?: number }).statusCode
            : undefined;

        if (statusCode === 404 || statusCode === 410) {
          await supabase.rpc("cleanup_stale_push_subscription", {
            p_dispatch_secret: vapidPrivateKey,
            p_endpoint: target.endpoint,
          });
        }
      }
    })
  );

  return NextResponse.json({ ok: true, sent });
}
