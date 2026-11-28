"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, Mail } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ShieldDivider } from "@/components/brand/ShieldDivider";
import { Button } from "@/components/ui/Button";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@barbeariaplanoa.com.br");
  const [password, setPassword] = useState("123456");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
            Modo visual de demonstração: clique em entrar para acessar o painel.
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
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-border-subtle bg-background pl-10 pr-3.5 text-sm text-foreground focus:border-gold-500 focus:outline-none"
              />
            </div>
          </div>

          <Button type="submit" size="lg" fullWidth>
            Entrar no painel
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
