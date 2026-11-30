"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, Mail } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ShieldDivider } from "@/components/brand/ShieldDivider";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { getSupabaseClient, supabaseConfig } from "@/lib/supabase/client";
import { checkIsAuthorizedAdmin } from "@/lib/supabase/repository";

export default function AdminLoginPage() {
  const router = useRouter();
  const { isAuthChecking, isAuthenticated, refreshFromSupabase } =
    useBarbershop();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthChecking && isAuthenticated) {
      router.replace("/admin");
    }
  }, [isAuthChecking, isAuthenticated, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const supabase = getSupabaseClient();
    if (!supabase || !supabaseConfig.isConfigured) {
      setError(
        "Supabase não configurado neste ambiente. Adicione as variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY."
      );
      return;
    }

    setLoading(true);
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError || !data.user) {
      setLoading(false);
      setError("E-mail ou senha inválidos. Verifique seus dados de acesso.");
      return;
    }

    const adminCheck = await checkIsAuthorizedAdmin(data.user.id);

    if (adminCheck.missingTables) {
      await supabase.auth.signOut();
      setLoading(false);
      setError(
        "Banco ainda não inicializado. Execute o arquivo supabase/schema.sql no Supabase antes de acessar."
      );
      return;
    }

    if (!adminCheck.authorized) {
      await supabase.auth.signOut();
      setLoading(false);
      setError(
        "Acesso negado: esta conta não está autorizada como administrador."
      );
      return;
    }

    await refreshFromSupabase();
    setLoading(false);
    router.replace("/admin");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandLogo size="medium" priority />
          <h1 className="mt-4 font-display text-xl font-bold tracking-[0.14em] text-foreground">
            PAINEL DO BARBEIRO
          </h1>
          <ShieldDivider className="mt-2.5" />
          <p className="mt-2.5 text-xs text-zinc-400">
            Acesso exclusivo do administrador · Barbearia Plano A
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xl"
        >
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400"
            >
              E-mail do administrador
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                placeholder="seuemail@exemplo.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground placeholder:text-zinc-500 focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400"
            >
              Senha
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground placeholder:text-zinc-500 focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-crimson-700/60 bg-crimson-900/40 px-3 py-2 text-xs leading-relaxed text-red-200">
              {error}
            </p>
          )}

          <Button
            type="submit"
            size="lg"
            fullWidth
            disabled={loading || isAuthChecking}
          >
            {loading
              ? "Verificando..."
              : isAuthChecking
              ? "Carregando..."
              : "Entrar no painel"}
          </Button>
        </form>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-gold-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para página de agendamento
          </Link>
        </div>
      </div>
    </div>
  );
}
