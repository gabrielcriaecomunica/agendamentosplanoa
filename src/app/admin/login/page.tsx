"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, Mail } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ShieldDivider } from "@/components/brand/ShieldDivider";
import { Button } from "@/components/ui/Button";
import { useBarbershop } from "@/context/BarbershopContext";
import { getSupabaseClient, supabaseConfig } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const { supabaseStatus } = useBarbershop();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const supabase = getSupabaseClient();
    if (!supabase || !supabaseConfig.isConfigured) {
      router.push("/admin");
      return;
    }

    setLoading(true);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);

    if (authError) {
      setError(
        "E-mail ou senha inválidos no Supabase Auth. Verifique o usuário cadastrado ou entre no modo visualização abaixo."
      );
      return;
    }

    router.push("/admin");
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
            Acesso administrativo · Barbearia Plano A
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xl"
        >
          <div className="rounded-xl border border-navy-800 bg-navy-900/70 px-3 py-2 text-xs text-zinc-300">
            {supabaseStatus === "connected"
              ? "Supabase conectado: entre com seu usuário cadastrado no Supabase Auth."
              : "Conectado ao projeto Supabase. Use sua conta admin ou entre em modo visualização."}
          </div>

          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-zinc-400"
            >
              E-mail
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                id="admin-email"
                type="email"
                required
                placeholder="admin@barbeariaplanoa.com.br"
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
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground placeholder:text-zinc-500 focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-crimson-700/60 bg-crimson-900/40 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}

          <Button type="submit" size="lg" fullWidth disabled={loading}>
            {loading ? "Entrando..." : "Entrar no painel"}
          </Button>

          {supabaseStatus !== "connected" && (
            <button
              type="button"
              onClick={() => router.push("/admin")}
              className="w-full py-1.5 text-center text-xs font-medium text-zinc-400 hover:text-gold-400 cursor-pointer"
            >
              Acessar painel em modo demonstração
            </button>
          )}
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
