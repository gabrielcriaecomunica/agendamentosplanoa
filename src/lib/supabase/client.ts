/**
 * Cliente Supabase (Placeholder para Etapa 2).
 *
 * Na próxima etapa, instalar `@supabase/supabase-js` e `@supabase/ssr`,
 * configurar `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`
 * nas variáveis de ambiente da Vercel e substituir os dados em memória
 * do `BarbershopContext` por consultas reais.
 */

export const supabaseConfig = {
  isConfigured: Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ),
  url: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
};
