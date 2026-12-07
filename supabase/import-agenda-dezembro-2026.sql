-- ============================================================================
-- Importação pontual dos 39 agendamentos de dezembro/2026 (sem contato)
-- Cole este SQL no SQL Editor do Supabase e clique em Run.
-- ============================================================================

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
  ('apt-imp-261208-01', 'PA-D01', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '09:00', '10:00', 'André', 'Sem contato', 'confirmed'),
  ('apt-imp-261208-02', 'PA-D02', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '14:15', '15:15', 'Gabriel', 'Sem contato', 'confirmed'),
  ('apt-imp-261208-03', 'PA-D03', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '15:15', '16:15', 'Henrique', 'Sem contato', 'confirmed'),
  ('apt-imp-261208-04', 'PA-D04', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '18:00', '19:00', 'Lucas', 'Sem contato', 'confirmed'),
  ('apt-imp-261208-05', 'PA-D05', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-08', '19:00', '20:00', 'Paulo Henrique', 'Sem contato', 'confirmed'),

  -- Quarta-feira, 09/12/2026
  ('apt-imp-261209-01', 'PA-D06', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-09', '19:00', '20:00', 'Adria', 'Sem contato', 'confirmed'),

  -- Quinta-feira, 10/12/2026
  ('apt-imp-261210-01', 'PA-D07', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-10', '09:00', '10:00', 'Sandro', 'Sem contato', 'confirmed'),
  ('apt-imp-261210-02', 'PA-D08', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-10', '18:00', '19:00', 'Daniel', 'Sem contato', 'confirmed'),

  -- Quinta-feira, 17/12/2026
  ('apt-imp-261217-01', 'PA-D09', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-17', '09:00', '10:00', 'Sandro', 'Sem contato', 'confirmed'),

  -- Sábado, 19/12/2026
  ('apt-imp-261219-01', 'PA-D10', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '09:00', '10:00', 'Jonathan (Ganhador da Band fm)', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-02', 'PA-D11', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '10:00', '11:00', 'Lucas', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-03', 'PA-D12', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '11:00', '12:00', 'Anderson', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-04', 'PA-D13', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '14:00', '15:00', 'Alexandre', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-05', 'PA-D14', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '15:00', '16:00', 'Samuel', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-06', 'PA-D15', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '16:00', '17:00', 'Paulo Henrique', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-07', 'PA-D16', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '17:00', '18:00', 'Paulo Henrique Filho', 'Sem contato', 'confirmed'),
  ('apt-imp-261219-08', 'PA-D17', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-19', '18:00', '19:00', 'Paulo Henrique Filho dois', 'Sem contato', 'confirmed'),

  -- Terça-feira, 22/12/2026
  ('apt-imp-261222-01', 'PA-D18', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-22', '17:00', '18:00', 'Ejhiovane', 'Sem contato', 'confirmed'),
  ('apt-imp-261222-02', 'PA-D19', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-22', '18:00', '19:00', 'Cliente do cabelo afro', 'Sem contato', 'confirmed'),
  ('apt-imp-261222-03', 'PA-D20', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-22', '19:00', '20:00', 'Mateus gordinho', 'Sem contato', 'confirmed'),

  -- Quarta-feira, 23/12/2026
  ('apt-imp-261223-01', 'PA-D21', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '09:00', '10:00', 'Sandro', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-02', 'PA-D22', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '10:00', '11:00', 'Mailson', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-03', 'PA-D23', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '14:00', '15:00', 'RL', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-04', 'PA-D24', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '15:00', '16:00', 'Anderson', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-05', 'PA-D25', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '16:00', '17:00', 'Gabriel', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-06', 'PA-D26', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '17:00', '18:00', 'Alemão', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-07', 'PA-D27', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '18:00', '19:00', 'Luiz', 'Sem contato', 'confirmed'),
  ('apt-imp-261223-08', 'PA-D28', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-23', '19:00', '20:00', 'Felipe', 'Sem contato', 'confirmed'),

  -- Quinta-feira, 24/12/2026
  ('apt-imp-261224-01', 'PA-D29', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-24', '10:00', '11:00', 'Christian', 'Sem contato', 'confirmed'),
  ('apt-imp-261224-02', 'PA-D30', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-24', '14:00', '15:00', 'Rayton', 'Sem contato', 'confirmed'),
  ('apt-imp-261224-03', 'PA-D31', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-24', '15:00', '16:00', 'Filho', 'Sem contato', 'confirmed'),
  ('apt-imp-261224-04', 'PA-D32', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-24', '16:00', '17:00', 'Jessica', 'Sem contato', 'confirmed'),

  -- Terça-feira, 29/12/2026
  ('apt-imp-261229-01', 'PA-D33', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-29', '09:00', '10:00', 'Sandro', 'Sem contato', 'confirmed'),
  ('apt-imp-261229-02', 'PA-D34', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-29', '18:00', '19:00', 'Daniel', 'Sem contato', 'confirmed'),
  ('apt-imp-261229-03', 'PA-D35', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-29', '19:00', '20:00', 'Julinho e João', 'Sem contato', 'confirmed'),

  -- Quarta-feira, 30/12/2026
  ('apt-imp-261230-01', 'PA-D36', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-30', '10:00', '11:00', 'Jessica', 'Sem contato', 'confirmed'),
  ('apt-imp-261230-02', 'PA-D37', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-30', '14:00', '15:00', 'RL', 'Sem contato', 'confirmed'),
  ('apt-imp-261230-03', 'PA-D38', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-30', '16:00', '17:00', 'Clesio', 'Sem contato', 'confirmed'),
  ('apt-imp-261230-04', 'PA-D39', 'srv-corte', 'brb-felipe', 'brb-felipe', '2026-12-30', '18:00', '19:00', 'Kayo', 'Sem contato', 'confirmed')
on conflict (id) do update set
  code = excluded.code,
  date = excluded.date,
  start_time = excluded.start_time,
  end_time = excluded.end_time,
  client_name = excluded.client_name,
  client_phone = excluded.client_phone,
  status = excluded.status;
