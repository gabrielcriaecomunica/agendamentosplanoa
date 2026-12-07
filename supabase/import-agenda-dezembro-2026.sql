-- ============================================================================
-- Importação de agendamentos de dezembro/2026 + permissão para marcar sem telefone
-- Cole este SQL no SQL Editor do Supabase (Run) para aplicar tudo de uma vez.
-- ============================================================================

-- 1) Permite que o barbeiro autenticado marque horários mesmo sem telefone do cliente
drop policy if exists "Public insert appointments" on public.appointments;
create policy "Public insert appointments" on public.appointments
  for insert to anon
  with check (
    status in ('pending', 'confirmed')
    and char_length(trim(client_name)) >= 2
    and char_length(regexp_replace(client_phone, '\D', '', 'g')) >= 10
  );

drop policy if exists "Admin insert appointments" on public.appointments;
create policy "Admin insert appointments" on public.appointments
  for insert to authenticated
  with check (
    public.is_admin()
    and status in ('pending', 'confirmed', 'completed')
    and char_length(trim(client_name)) >= 2
  );

-- 2) Insere os 39 agendamentos das imagens (dezembro de 2026)
insert into public.appointments (
  id,
  code,
  service_id,
  barber_id,
  assigned_barber_id,
  date,
  start_time,
  end_time,
  client_name,
  client_phone,
  status
) values
  -- Terça-feira, 08/12/2026
  ('apt-imp-261208-01', 'PA-2601', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '09:00', '10:00', 'André', 'Sem contato', 'confirmed'),
  ('apt-imp-261208-02', 'PA-2602', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '14:15', '15:15', 'Gabriel', 'Sem contato', 'confirmed'),
  ('apt-imp-261208-03', 'PA-2603', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '15:15', '16:15', 'Henrique', 'Sem contato', 'confirmed'),
  ('apt-imp-261208-04', 'PA-2604', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '18:00', '19:00', 'Lucas', 'Sem contato', 'confirmed'),
  ('apt-imp-261208-05', 'PA-2605', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '19:00', '20:00', 'Paulo Henrique', 'Sem contato', 'confirmed'),

  -- Quarta-feira, 09/12/2026
  ('apt-imp-261209-01', 'PA-2606', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-09', '19:00', '20:00', 'Adria', 'Sem contato', 'confirmed'),

  -- Quinta-feira, 10/12/2026
  ('apt-imp-261210-01', 'PA-2607', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-10', '09:00', '10:00', 'Sandro', 'Sem contato', 'confirmed'),
  ('apt-imp-261210-02', 'PA-2608', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-10', '18:00', '19:00', 'Daniel', 'Sem contato', 'confirmed'),

  -- Quinta-feira, 17/12/2026
  ('apt-imp-261217-01', 'PA-2609', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-17', '09:00', '10:00', 'Sandro', 'Sem contato', 'confirmed'),

  -- Sábado, 19/12/2026
  ('apt-imp-261219-01', 'PA-2610', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '09:00', '10:00', 'Jonathan (Ganhador da Band fm)', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-02', 'PA-2611', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '10:00', '11:00', 'Lucas', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-03', 'PA-2612', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '11:00', '12:00', 'Anderson', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-04', 'PA-2613', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '14:00', '15:00', 'Alexandre', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-05', 'PA-2614', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '15:00', '16:00', 'Samuel', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-06', 'PA-2615', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '16:00', '17:00', 'Paulo Henrique', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-07', 'PA-2616', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '17:00', '18:00', 'Paulo Henrique Filho', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-08', 'PA-2617', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '18:00', '19:00', 'Paulo Henrique Filho dois', 'Sem contato', 'confirmed'),

  -- Terça-feira, 22/12/2026
  ('apt-imp-261222-01', 'PA-2618', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-22', '17:00', '18:00', 'Ejhiovane', 'Sem contato', 'confirmed'),
  ('apt-imp-261222-02', 'PA-2619', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-22', '18:00', '19:00', 'Cliente do cabelo afro', 'Sem contato', 'confirmed'),
  ('apt-imp-261222-03', 'PA-2620', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-22', '19:00', '20:00', 'Mateus gordinho', 'Sem contato', 'confirmed'),

  -- Quarta-feira, 23/12/2026
  ('apt-imp-261223-01', 'PA-2621', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '09:00', '10:00', 'Sandro', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-02', 'PA-2622', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '10:00', '11:00', 'Mailson', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-03', 'PA-2623', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '14:00', '15:00', 'RL', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-04', 'PA-2624', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '15:00', '16:00', 'Anderson', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-05', 'PA-2625', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '16:00', '17:00', 'Gabriel', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-06', 'PA-2626', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '17:00', '18:00', 'Alemão', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-07', 'PA-2627', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '18:00', '19:00', 'Luiz', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-08', 'PA-2628', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '19:00', '20:00', 'Felipe', 'Sem contato', 'confirmed'),

  -- Quinta-feira, 24/12/2026
  ('apt-imp-261224-01', 'PA-2629', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-24', '10:00', '11:00', 'Christian', 'Sem contato', 'confirmed'),
  ('apt-imp-261224-02', 'PA-2630', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-24', '14:00', '15:00', 'Rayton', 'Sem contato', 'confirmed'),
  ('apt-imp-261224-03', 'PA-2631', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-24', '15:00', '16:00', 'Filho', 'Sem contato', 'confirmed'),
  ('apt-imp-261224-04', 'PA-2632', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-24', '16:00', '17:00', 'Jessica', 'Sem contato', 'confirmed'),

  -- Terça-feira, 29/12/2026
  ('apt-imp-261229-01', 'PA-2633', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-29', '09:00', '10:00', 'Sandro', 'Sem contato', 'confirmed'),
  ('apt-imp-261229-02', 'PA-2634', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-29', '18:00', '19:00', 'Daniel', 'Sem contato', 'confirmed'),
  ('apt-imp-261229-03', 'PA-2635', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-29', '19:00', '20:00', 'Julinho e João', 'Sem contato', 'confirmed'),

  -- Quarta-feira, 30/12/2026
  ('apt-imp-261230-01', 'PA-2636', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-30', '10:00', '11:00', 'Jessica', 'Sem contato', 'confirmed'),
  ('apt-imp-261230-02', 'PA-2637', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-30', '14:00', '15:00', 'RL', 'Sem contato', 'confirmed'),
  ('apt-imp-261230-03', 'PA-2638', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-30', '16:00', '17:00', 'Clesio', 'Sem contato', 'confirmed'),
  ('apt-imp-261230-04', 'PA-2639', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-30', '18:00', '19:00', 'Kayo', 'Sem contato', 'confirmed')
on conflict (id) do update set
  date = excluded.date,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  client_name = excluded.client_name,
  client_phone = excluded.client_phone,
  status = excluded.status;
