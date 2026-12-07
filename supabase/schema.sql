-- ============================================================================
-- Barbearia Plano A - Schema SQL para Supabase (PostgreSQL)
-- Execute este script no SQL Editor do projeto Supabase.
-- Seguro para reexecução: não remove tabelas nem dados existentes.
-- ============================================================================

-- 1. Tabelas principais ------------------------------------------------------

create table if not exists public.barbershop_settings (
  id text primary key default 'default',
  name text not null,
  subtitle text not null,
  address text not null,
  neighborhood text not null,
  phone text not null,
  whatsapp_digits text not null,
  slot_interval_minutes integer not null default 30,
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id text primary key,
  name text not null,
  description text not null default '',
  duration_minutes integer not null check (duration_minutes >= 5),
  price_cents integer not null check (price_cents >= 0),
  active boolean not null default true,
  display_order integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.barbers (
  id text primary key,
  name text not null,
  role text not null default 'Barbeiro',
  specialty text not null default '',
  active boolean not null default true,
  avatar_initials text not null,
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.barbers add column if not exists avatar_url text;

create table if not exists public.business_hours (
  day_of_week integer primary key check (day_of_week between 0 and 6),
  day_label text not null,
  is_open boolean not null default false,
  open_time text not null default '09:00',
  close_time text not null default '19:00',
  break_start text,
  break_end text
);

create table if not exists public.blocked_slots (
  id text primary key,
  date date not null,
  barber_id text not null default 'all',
  all_day boolean not null default false,
  start_time text,
  end_time text,
  reason text not null default 'Indisponibilidade',
  created_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id text primary key,
  code text not null unique,
  service_id text not null references public.services(id) on delete restrict,
  barber_id text,
  assigned_barber_id text not null references public.barbers(id) on delete restrict,
  date date not null,
  start_time text not null,
  end_time text not null,
  client_name text not null,
  client_phone text not null,
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

-- Tabela de administradores autorizados vinculada ao auth.uid() do Supabase Auth
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  label text not null default 'Administrador',
  created_at timestamptz not null default now()
);

-- Dispositivos autorizados do admin para receber notificações Push
create table if not exists public.push_subscriptions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

-- Segredos internos (sem qualquer acesso via API pública ou autenticada)
create table if not exists public.private_secrets (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_appointments_date on public.appointments(date);
create index if not exists idx_appointments_assigned_barber on public.appointments(assigned_barber_id, date);
create index if not exists idx_blocked_slots_date on public.blocked_slots(date);

-- Habilita Realtime para atualização instantânea quando o app estiver aberto
do $$
begin
  alter publication supabase_realtime add table public.appointments;
exception when others then
  null;
end $$;

-- 2. Função auxiliar de autorização via auth.uid() -------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- 3. Privilégios de tabela + Row Level Security (RLS) -------------------------

grant usage on schema public to anon, authenticated;

-- Catálogo e horários: leitura para cliente, gestão protegida por RLS para admin
grant select on public.barbershop_settings, public.services, public.barbers, public.business_hours, public.blocked_slots to anon;
grant select, insert, update, delete on public.barbershop_settings, public.services, public.barbers, public.business_hours, public.blocked_slots to authenticated;

-- Agendamentos: cliente público só tem INSERT (sem SELECT/UPDATE/DELETE)
grant insert on public.appointments to anon;
grant select, insert, update, delete on public.appointments to authenticated;

-- Lista de administradores: somente leitura da própria linha por usuário autenticado
grant select on public.admin_users to authenticated;

-- Assinaturas de notificação push: somente administrador autenticado (zero acesso anon)
grant select, insert, update, delete on public.push_subscriptions to authenticated;

alter table public.barbershop_settings enable row level security;
alter table public.services enable row level security;
alter table public.barbers enable row level security;
alter table public.business_hours enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.appointments enable row level security;
alter table public.admin_users enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.private_secrets enable row level security;

-- admin_users: somente o próprio admin autenticado lê sua linha; escrita bloqueada pela API
drop policy if exists "Admin read own authorization" on public.admin_users;
create policy "Admin read own authorization" on public.admin_users
  for select to authenticated
  using (auth.uid() = user_id);

-- push_subscriptions: apenas o admin autenticado (auth.uid()) gerencia seus aparelhos
drop policy if exists "Admin manage own push subscriptions" on public.push_subscriptions;
create policy "Admin manage own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using (public.is_admin() and auth.uid() = user_id)
  with check (public.is_admin() and auth.uid() = user_id);

-- Leitura pública apenas do catálogo, endereço, expediente e bloqueios
drop policy if exists "Public read settings" on public.barbershop_settings;
create policy "Public read settings" on public.barbershop_settings
  for select using (true);

drop policy if exists "Public read services" on public.services;
create policy "Public read services" on public.services
  for select using (true);

drop policy if exists "Public read barbers" on public.barbers;
create policy "Public read barbers" on public.barbers
  for select using (true);

drop policy if exists "Public read business_hours" on public.business_hours;
create policy "Public read business_hours" on public.business_hours
  for select using (true);

drop policy if exists "Public read blocked_slots" on public.blocked_slots;
create policy "Public read blocked_slots" on public.blocked_slots
  for select using (true);

-- Agendamentos: apenas o administrador autorizado (public.is_admin()) consulta todos
drop policy if exists "Public read appointments" on public.appointments;
drop policy if exists "Admin read appointments" on public.appointments;
create policy "Admin read appointments" on public.appointments
  for select to authenticated
  using (public.is_admin());

-- Clientes públicos podem criar agendamentos sem login (com validação mínima de integridade)
drop policy if exists "Public insert appointments" on public.appointments;
create policy "Public insert appointments" on public.appointments
  for insert to anon
  with check (
    status in ('pending', 'confirmed')
    and char_length(trim(client_name)) >= 2
    and char_length(regexp_replace(client_phone, '\D', '', 'g')) >= 10
  );

-- Administrador autenticado pode criar agendamentos manualmente (inclusive sem telefone)
drop policy if exists "Admin insert appointments" on public.appointments;
create policy "Admin insert appointments" on public.appointments
  for insert to authenticated
  with check (
    public.is_admin()
    and status in ('pending', 'confirmed', 'completed')
    and char_length(trim(client_name)) >= 2
  );

-- Operações administrativas protegidas exclusivamente por public.is_admin() (auth.uid())
drop policy if exists "Authenticated manage settings" on public.barbershop_settings;
drop policy if exists "Admin manage settings" on public.barbershop_settings;
create policy "Admin manage settings" on public.barbershop_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Authenticated manage services" on public.services;
drop policy if exists "Admin manage services" on public.services;
create policy "Admin manage services" on public.services
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Authenticated manage barbers" on public.barbers;
drop policy if exists "Admin manage barbers" on public.barbers;
create policy "Admin manage barbers" on public.barbers
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Authenticated manage business_hours" on public.business_hours;
drop policy if exists "Admin manage business_hours" on public.business_hours;
create policy "Admin manage business_hours" on public.business_hours
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Authenticated manage blocked_slots" on public.blocked_slots;
drop policy if exists "Admin manage blocked_slots" on public.blocked_slots;
create policy "Admin manage blocked_slots" on public.blocked_slots
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Authenticated update delete appointments" on public.appointments;
drop policy if exists "Admin update appointments" on public.appointments;
create policy "Admin update appointments" on public.appointments
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Authenticated delete appointments" on public.appointments;
drop policy if exists "Admin delete appointments" on public.appointments;
create policy "Admin delete appointments" on public.appointments
  for delete to authenticated
  using (public.is_admin());

-- 4. Funções RPC seguras para o cliente público -------------------------------

-- Retorna apenas horários ocupados (sem nome, telefone ou código de outros clientes)
create or replace function public.get_occupied_slots(
  p_from_date date,
  p_to_date date
)
returns table (
  assigned_barber_id text,
  date date,
  start_time text,
  end_time text
)
language sql
security definer
set search_path = public
as $$
  select
    a.assigned_barber_id,
    a.date,
    a.start_time,
    a.end_time
  from public.appointments a
  where a.date between p_from_date and p_to_date
    and a.status <> 'cancelled';
$$;

revoke all on function public.get_occupied_slots(date, date) from public;
grant execute on function public.get_occupied_slots(date, date) to anon, authenticated;

-- Permite ao cliente consultar exclusivamente o próprio agendamento via código + telefone
create or replace function public.get_my_appointment(
  p_code text,
  p_phone text
)
returns table (
  id text,
  code text,
  service_id text,
  barber_id text,
  assigned_barber_id text,
  date date,
  start_time text,
  end_time text,
  client_name text,
  client_phone text,
  status text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    a.id,
    a.code,
    a.service_id,
    a.barber_id,
    a.assigned_barber_id,
    a.date,
    a.start_time,
    a.end_time,
    a.client_name,
    a.client_phone,
    a.status,
    a.created_at
  from public.appointments a
  where upper(trim(a.code)) = upper(trim(p_code))
    and regexp_replace(a.client_phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')
  limit 1;
$$;

revoke all on function public.get_my_appointment(text, text) from public;
grant execute on function public.get_my_appointment(text, text) to anon, authenticated;

-- 2b) Permite ao cliente consultar exclusivamente os próprios agendamentos apenas pelo telefone exato (mínimo 10 dígitos)
create or replace function public.get_my_appointments_by_phone(
  p_phone text
)
returns table (
  id text,
  code text,
  service_id text,
  barber_id text,
  assigned_barber_id text,
  date date,
  start_time text,
  end_time text,
  client_name text,
  client_phone text,
  status text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    a.id,
    a.code,
    a.service_id,
    a.barber_id,
    a.assigned_barber_id,
    a.date,
    a.start_time,
    a.end_time,
    a.client_name,
    a.client_phone,
    a.status,
    a.created_at
  from public.appointments a
  where char_length(regexp_replace(p_phone, '\D', '', 'g')) >= 10
    and regexp_replace(a.client_phone, '\D', '', 'g') = regexp_replace(p_phone, '\D', '', 'g')
  order by a.date desc, a.start_time desc
  limit 10;
$$;

revoke all on function public.get_my_appointments_by_phone(text) from public;
grant execute on function public.get_my_appointments_by_phone(text) to anon, authenticated;

-- 3) Retorna aparelhos do admin apenas para o servidor Vercel autenticado com VAPID_PRIVATE_KEY
create or replace function public.get_push_targets_for_new_appointment(
  p_dispatch_secret text,
  p_appointment_id text
)
returns table (
  endpoint text,
  p256dh text,
  auth text,
  client_name text,
  date date,
  start_time text,
  service_name text
)
language sql
security definer
set search_path = public
as $$
  select
    ps.endpoint,
    ps.p256dh,
    ps.auth,
    a.client_name,
    a.date,
    a.start_time,
    s.name as service_name
  from public.private_secrets sec
  join public.appointments a on a.id = p_appointment_id
  join public.services s on s.id = a.service_id
  join public.push_subscriptions ps on true
  where sec.key = 'push_dispatch_secret'
    and sec.value = p_dispatch_secret
    and a.status in ('pending', 'confirmed');
$$;

revoke all on function public.get_push_targets_for_new_appointment(text, text) from public;
grant execute on function public.get_push_targets_for_new_appointment(text, text) to anon, authenticated;

-- 4) Remove inscrição expirada (410/404) apenas mediante segredo do servidor
create or replace function public.cleanup_stale_push_subscription(
  p_dispatch_secret text,
  p_endpoint text
)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subscriptions ps
  where ps.endpoint = p_endpoint
    and exists (
      select 1
      from public.private_secrets sec
      where sec.key = 'push_dispatch_secret'
        and sec.value = p_dispatch_secret
    );
$$;

revoke all on function public.cleanup_stale_push_subscription(text, text) from public;
grant execute on function public.cleanup_stale_push_subscription(text, text) to anon, authenticated;

-- 5. Dados iniciais da Barbearia Plano A -------------------------------------

insert into public.barbershop_settings (
  id, name, subtitle, address, neighborhood, phone, whatsapp_digits, slot_interval_minutes
) values (
  'default',
  'Barbearia Plano A',
  'Cortes clássicos, navalha e precisão',
  'R. Dr. Pedro Rangel, 548',
  'São João, Itajaí - SC, 88304-430',
  '(47) 9703-7143',
  '554797037143',
  30
) on conflict (id) do update set
  address = excluded.address,
  neighborhood = excluded.neighborhood,
  phone = excluded.phone,
  whatsapp_digits = excluded.whatsapp_digits;

insert into public.services (id, name, description, duration_minutes, price_cents, active, display_order) values
  ('srv-corte', 'Cabelo', 'Corte tradicional ou degradê com finalização.', 40, 4000, true, 1),
  ('srv-barba', 'Barba', 'Alinhamento completo e acabamento na navalha.', 30, 3500, true, 2),
  ('srv-sobrancelha', 'Sobrancelha', 'Design discreto e limpeza dos fios na navalha.', 15, 1500, true, 3),
  ('srv-combo', 'Cabelo e barba', 'Combo completo de corte e barba.', 60, 7000, true, 4),
  ('srv-combo-completo', 'Cabelo, barba e sobrancelha', 'Pacote completo de cabelo, barba e sobrancelha.', 60, 8000, true, 5),
  ('srv-limpeza-pele', 'Limpeza de pele', 'Higienização facial para renovação e cuidado da pele.', 30, 3500, true, 6),
  ('srv-cera-ouvido', 'Depilação com cera ouvido', 'Remoção rápida e higiênica dos pelos do ouvido.', 15, 1500, true, 7),
  ('srv-cera-nariz', 'Depilação com cera nariz', 'Remoção rápida e higiênica dos pelos do nariz.', 15, 1500, true, 8)
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  duration_minutes = excluded.duration_minutes,
  price_cents = excluded.price_cents,
  active = excluded.active,
  display_order = excluded.display_order;

delete from public.services
where id = 'srv-maquina'
  and not exists (select 1 from public.appointments where service_id = 'srv-maquina');
update public.services set active = false where id = 'srv-maquina';

insert into public.barbers (id, name, role, specialty, active, avatar_initials) values
  ('brb-felipe', 'Felipe', 'Barbeiro', 'Cortes clássicos, degradê e barba na navalha', true, 'FE')
on conflict (id) do nothing;

insert into public.business_hours (day_of_week, day_label, is_open, open_time, close_time, break_start, break_end) values
  (0, 'Domingo', false, '09:00', '14:00', null, null),
  (1, 'Segunda-feira', false, '09:00', '19:00', null, null),
  (2, 'Terça-feira', true, '09:00', '20:00', '12:00', '14:00'),
  (3, 'Quarta-feira', true, '09:00', '20:00', '12:00', '14:00'),
  (4, 'Quinta-feira', true, '09:00', '20:00', '12:00', '14:00'),
  (5, 'Sexta-feira', true, '09:00', '20:00', '12:00', '14:00'),
  (6, 'Sábado', true, '09:00', '18:00', '12:00', '14:00')
on conflict (day_of_week) do update set
  is_open = excluded.is_open,
  open_time = excluded.open_time,
  close_time = excluded.close_time,
  break_start = excluded.break_start,
  break_end = excluded.break_end;

-- ============================================================================
-- 6. VINCULAR O ADMINISTRADOR AUTORIZADO (FELIPE)
-- Crie o usuário em Authentication -> Users com o e-mail "felipe@planoa.local"
-- (Auto Confirm User marcado). No site, o Felipe digita apenas "felipe".
-- ============================================================================
insert into public.admin_users (user_id, label)
select id, 'Felipe'
from auth.users
where lower(email) = lower('felipe@planoa.local')
on conflict (user_id) do nothing;
