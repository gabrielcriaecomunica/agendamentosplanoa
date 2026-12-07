import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const OWNER_EMAIL = "felipe@planoa.local";

function normalizeUsername(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/@planoa\.local$/i, "")
    .replace(/[^a-z0-9._-]/g, "");
}

async function authorizeOwner(request: Request) {
  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
  const supabaseAnonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ""
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      ok: false as const,
      status: 500,
      message: "Variáveis do Supabase não configuradas no servidor.",
    };
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    return {
      ok: false as const,
      status: 401,
      message: "Sessão expirada. Entre novamente como Felipe.",
    };
  }

  const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: userErr } = await anonClient.auth.getUser(token);
  const caller = userData.user;

  if (
    userErr ||
    !caller ||
    (caller.email ?? "").trim().toLowerCase() !== OWNER_EMAIL
  ) {
    return {
      ok: false as const,
      status: 403,
      message: "Apenas o Felipe pode gerenciar acessos de barbeiros.",
    };
  }

  if (!serviceRoleKey) {
    return {
      ok: true as const,
      configured: false as const,
      adminClient: null,
    };
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Confirma também que o Felipe está registrado em admin_users
  const { data: ownerRow } = await adminClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", caller.id)
    .maybeSingle();

  if (!ownerRow?.user_id) {
    return {
      ok: false as const,
      status: 403,
      message: "Conta principal não encontrada em admin_users.",
    };
  }

  return {
    ok: true as const,
    configured: true as const,
    adminClient,
  };
}

export async function GET(request: Request) {
  const auth = await authorizeOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, message: auth.message },
      { status: auth.status }
    );
  }

  if (!auth.configured || !auth.adminClient) {
    return NextResponse.json({
      ok: true,
      configured: false,
      accounts: [],
    });
  }

  const [adminRowsRes, usersListRes] = await Promise.all([
    auth.adminClient
      .from("admin_users")
      .select("user_id, label, created_at")
      .order("created_at"),
    auth.adminClient.auth.admin.listUsers({ page: 1, perPage: 200 }),
  ]);

  if (adminRowsRes.error || usersListRes.error) {
    return NextResponse.json(
      {
        ok: false,
        message: "Não foi possível carregar os acessos cadastrados.",
      },
      { status: 500 }
    );
  }

  const userById = new Map(
    (usersListRes.data?.users ?? []).map((u) => [u.id, u])
  );

  const accounts = (adminRowsRes.data ?? [])
    .map((row) => {
      const authUser = userById.get(row.user_id);
      const email = (authUser?.email ?? "").trim().toLowerCase();
      if (!email || email === OWNER_EMAIL) return null;
      return {
        userId: row.user_id,
        email,
        username: email.replace(/@planoa\.local$/i, ""),
        label: row.label,
        createdAt: row.created_at,
      };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return NextResponse.json({
    ok: true,
    configured: true,
    accounts,
  });
}

export async function POST(request: Request) {
  const auth = await authorizeOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, message: auth.message },
      { status: auth.status }
    );
  }

  if (!auth.configured || !auth.adminClient) {
    return NextResponse.json(
      {
        ok: false,
        code: "missing_service_role",
        message:
          "Adicione SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente da Vercel e faça Redeploy (configuração única) para criar logins direto pelo app.",
      },
      { status: 503 }
    );
  }

  let body: { username?: string; password?: string; label?: string };
  try {
    body = (await request.json()) as {
      username?: string;
      password?: string;
      label?: string;
    };
  } catch {
    return NextResponse.json(
      { ok: false, message: "Requisição inválida." },
      { status: 400 }
    );
  }

  const username = normalizeUsername(body.username ?? "");
  const password = (body.password ?? "").trim();
  const label = (body.label ?? "").trim() || username;

  if (username.length < 3 || username.length > 32) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Informe um usuário com 3 a 32 caracteres (letras, números, ponto ou hífen).",
      },
      { status: 400 }
    );
  }

  if (username === "felipe") {
    return NextResponse.json(
      {
        ok: false,
        message: 'O usuário "felipe" é reservado ao administrador.',
      },
      { status: 400 }
    );
  }

  const targetEmail = `${username}@planoa.local`;
  const listRes = await auth.adminClient.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });

  if (listRes.error) {
    return NextResponse.json(
      { ok: false, message: "Erro ao verificar usuários existentes." },
      { status: 500 }
    );
  }

  const existingUser = (listRes.data?.users ?? []).find(
    (u) => (u.email ?? "").trim().toLowerCase() === targetEmail
  );

  let targetUserId = existingUser?.id ?? "";

  if (existingUser) {
    if (password && password.length < 6) {
      return NextResponse.json(
        { ok: false, message: "A senha deve ter no mínimo 6 caracteres." },
        { status: 400 }
      );
    }
    if (password) {
      const upd = await auth.adminClient.auth.admin.updateUserById(
        existingUser.id,
        {
          password,
          email_confirm: true,
          user_metadata: { label },
        }
      );
      if (upd.error) {
        return NextResponse.json(
          { ok: false, message: upd.error.message },
          { status: 400 }
        );
      }
    }
  } else {
    if (password.length < 6) {
      return NextResponse.json(
        {
          ok: false,
          message: "Informe uma senha com pelo menos 6 caracteres.",
        },
        { status: 400 }
      );
    }

    const created = await auth.adminClient.auth.admin.createUser({
      email: targetEmail,
      password,
      email_confirm: true,
      user_metadata: { label },
    });

    if (created.error || !created.data.user) {
      return NextResponse.json(
        {
          ok: false,
          message:
            created.error?.message ?? "Não foi possível criar o usuário.",
        },
        { status: 400 }
      );
    }
    targetUserId = created.data.user.id;
  }

  const { error: adminInsertErr } = await auth.adminClient
    .from("admin_users")
    .upsert(
      {
        user_id: targetUserId,
        label,
      },
      { onConflict: "user_id" }
    );

  if (adminInsertErr) {
    return NextResponse.json(
      { ok: false, message: adminInsertErr.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    account: {
      userId: targetUserId,
      email: targetEmail,
      username,
      label,
    },
  });
}

export async function DELETE(request: Request) {
  const auth = await authorizeOwner(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, message: auth.message },
      { status: auth.status }
    );
  }

  if (!auth.configured || !auth.adminClient) {
    return NextResponse.json(
      { ok: false, message: "SUPABASE_SERVICE_ROLE_KEY não configurada." },
      { status: 503 }
    );
  }

  let userId = "";
  try {
    const body = (await request.json()) as { userId?: string };
    userId = (body.userId ?? "").trim();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Requisição inválida." },
      { status: 400 }
    );
  }

  if (!userId) {
    return NextResponse.json(
      { ok: false, message: "Usuário não informado." },
      { status: 400 }
    );
  }

  const { data: targetData } = await auth.adminClient.auth.admin.getUserById(
    userId
  );
  if ((targetData.user?.email ?? "").trim().toLowerCase() === OWNER_EMAIL) {
    return NextResponse.json(
      { ok: false, message: "Não é permitido remover a conta do Felipe." },
      { status: 400 }
    );
  }

  await auth.adminClient.from("admin_users").delete().eq("user_id", userId);
  await auth.adminClient.auth.admin.deleteUser(userId);

  return NextResponse.json({ ok: true });
}
