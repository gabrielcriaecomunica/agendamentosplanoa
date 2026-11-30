-- ============================================================================
-- Barbearia Plano A - Schema SQL para Supabase (PostgreSQL)
-- Execute este script no SQL Editor do projeto Supabase.
-- ============================================================================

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
  created_at timestamptz not null default now()
);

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

create index if not exists idx_appointments_date on public.appointments(date);
create index if not exists idx_appointments_assigned_barber on public.appointments(assigned_barber_id, date);
create index if not exists idx_blocked_slots_date on public.blocked_slots(date);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
alter table public.barbershop_settings enable row level security;
alter table public.services enable row level security;
alter table public.barbers enable row level security;
alter table public.business_hours enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.appointments enable row level security;

-- Leitura pública do catálogo, expediente, bloqueios e horários ocupados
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

drop policy if exists "Public read appointments" on public.appointments;
create policy "Public read appointments" on public.appointments
  for select using (true);

-- Clientes públicos podem criar novos agendamentos
drop policy if exists "Public insert appointments" on public.appointments;
create policy "Public insert appointments" on public.appointments
  for insert with check (true);

-- Usuários autenticados (admin/barbeiros) gerenciam todo o painel
drop policy if exists "Authenticated manage settings" on public.barbershop_settings;
create policy "Authenticated manage settings" on public.barbershop_settings
  for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated manage services" on public.services;
create policy "Authenticated manage services" on public.services
  for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated manage barbers" on public.barbers;
create policy "Authenticated manage barbers" on public.barbers
  for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated manage business_hours" on public.business_hours;
create policy "Authenticated manage business_hours" on public.business_hours
  for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated manage blocked_slots" on public.blocked_slots;
create policy "Authenticated manage blocked_slots" on public.blocked_slots
  for all to authenticated using (true) with check (true);

drop policy if exists "Authenticated update delete appointments" on public.appointments;
create policy "Authenticated update delete appointments" on public.appointments
  for update to authenticated using (true) with check (true);

drop policy if exists "Authenticated delete appointments" on public.appointments;
create policy "Authenticated delete appointments" on public.appointments
  for delete to authenticated using (true);

-- ============================================================================
-- Dados iniciais da Barbearia Plano A
-- ============================================================================
insert into public.barbershop_settings (
  id, name, subtitle, address, neighborhood, phone, whatsapp_digits, slot_interval_minutes
) values (
  'default',
  'Barbearia Plano A',
  'Cortes clássicos, navalha e precisão',
  'Av. Central, 480 — Sala 02',
  'Centro',
  '(11) 98420-1010',
  '5511984201010',
  30
) on conflict (id) do nothing;

insert into public.services (id, name, description, duration_minutes, price_cents, active, display_order) values
  ('srv-corte', 'Corte Tradicional ou Degradê', 'Acabamento na navalha, lavagem e finalização.', 40, 5500, true, 1),
  ('srv-barba', 'Barba Completa na Navalha', 'Toalha quente, alinhamento preciso e pós-barba.', 30, 4000, true, 2),
  ('srv-combo', 'Combo Plano A (Corte + Barba)', 'Experiência completa de corte, barba e sobrancelha.', 60, 8500, true, 3),
  ('srv-maquina', 'Corte na Máquina', 'Corte uniforme com acabamento limpo na navalha.', 25, 3500, true, 4),
  ('srv-sobrancelha', 'Sobrancelha na Navalha', 'Design discreto e limpeza dos fios.', 15, 2000, true, 5)
on conflict (id) do nothing;

insert into public.barbers (id, name, role, specialty, active, avatar_initials) values
  ('brb-gabriel', 'Gabriel Martins', 'Barbeiro Fundador', 'Degradê, navalhado e barba clássica', true, 'GM'),
  ('brb-rafael', 'Rafael Costa', 'Barbeiro Sênior', 'Tesoura, social e acabamento', true, 'RC'),
  ('brb-lucas', 'Lucas Ferreira', 'Barbeiro', 'Fade americano e freestyle', true, 'LF')
on conflict (id) do nothing;

insert into public.business_hours (day_of_week, day_label, is_open, open_time, close_time, break_start, break_end) values
  (0, 'Domingo', false, '09:00', '14:00', null, null),
  (1, 'Segunda-feira', false, '09:00', '19:00', null, null),
  (2, 'Terça-feira', true, '09:00', '20:00', '12:00', '13:00'),
  (3, 'Quarta-feira', true, '09:00', '20:00', '12:00', '13:00'),
  (4, 'Quinta-feira', true, '09:00', '20:00', '12:00', '13:00'),
  (5, 'Sexta-feira', true, '09:00', '20:00', '12:00', '13:00'),
  (6, 'Sábado', true, '09:00', '18:00', null, null)
on conflict (day_of_week) do nothing;
