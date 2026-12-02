-- Orbitta360 — pesquisa por link na validação com clientes.
-- Aplique depois de 0020 a 0022, ANTES de publicar o código que usa estas tabelas.
--
-- Além das entrevistas guiadas, o líder do segmento pode abrir uma "campanha": um link público (sem login) que um
-- grupo de profissionais responde sozinho. As respostas entram nas MESMAS tabelas da entrevista (cartões e reações),
-- marcadas com origem "pesquisa" e com a campanha, para o relatório comparar as duas fontes e cruzar por perfil.
--
-- Quem responde não tem login: a página pública grava pelo servidor (service role), depois de conferir o token da
-- campanha. O banco continua fechado para anon. Não guarda nome nem e-mail junto das respostas: o contato opcional
-- (para receber o resultado ou conversar) fica em tabela à parte, sem ligação com a resposta. Não altera dados existentes.

create table public.validation_surveys (
  id uuid primary key default gen_random_uuid(),
  segment_id uuid not null references public.segments (id) on delete cascade,
  -- segredo do link: 32 caracteres hexadecimais aleatórios
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  label text not null check (btrim(label) <> '' and length(label) <= 120),            -- o grupo ou canal (interno)
  intro text not null default '' check (length(intro) <= 600),                          -- recado na abertura, para quem responde
  org_types text not null default '' check (length(org_types) <= 800),                  -- tipos de instituição, um por linha
  org_sizes text not null default '' check (length(org_sizes) <= 600),                  -- faixas de porte, uma por linha
  ask_region boolean not null default true,                                              -- pergunta o estado (UF)
  status text not null default 'aberta' check (status in ('aberta', 'encerrada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index validation_surveys_segment on public.validation_surveys (segment_id, created_at desc);

alter table public.validation_interviews
  add column source text not null default 'entrevista' check (source in ('entrevista', 'pesquisa')),
  add column survey_id uuid references public.validation_surveys (id),
  add column region text not null default '' check (length(region) <= 60),
  add constraint validation_interviews_source_survey check ((source = 'pesquisa') = (survey_id is not null));
create index validation_interviews_survey on public.validation_interviews (survey_id) where survey_id is not null;

-- contato de quem topou receber o resultado ou conversar; sem ligação com a resposta de propósito
create table public.validation_survey_contacts (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.validation_surveys (id),
  segment_id uuid not null references public.segments (id) on delete cascade,
  contact text not null check (btrim(contact) <> '' and length(contact) <= 200),
  wants_result boolean not null default true,
  wants_talk boolean not null default false,
  created_at timestamptz not null default now()
);
create index validation_survey_contacts_segment on public.validation_survey_contacts (segment_id, created_at desc);

create trigger validation_surveys_guard before insert or update on public.validation_surveys
  for each row execute function public.tg_strategy_guard();
create trigger audit_validation_surveys after insert or update or delete on public.validation_surveys
  for each row execute function public.audit_trigger();

alter table public.validation_surveys enable row level security;
alter table public.validation_survey_contacts enable row level security;

create policy validation_surveys_access on public.validation_surveys for all to authenticated
  using (public.is_admin() or public.is_segment_leader(segment_id))
  with check (public.is_admin() or public.is_segment_leader(segment_id));
-- o líder lê e apaga os contatos do próprio segmento; quem grava é só o servidor da página pública
create policy validation_survey_contacts_read on public.validation_survey_contacts for select to authenticated
  using (public.is_admin() or public.is_segment_leader(segment_id));
create policy validation_survey_contacts_delete on public.validation_survey_contacts for delete to authenticated
  using (public.is_admin() or public.is_segment_leader(segment_id));

revoke all on public.validation_surveys, public.validation_survey_contacts from anon;
revoke all on public.validation_surveys, public.validation_survey_contacts from authenticated;
-- campanhas não se apagam (encerram-se); as respostas delas ficam no segmento
grant select, insert, update on public.validation_surveys to authenticated;
grant select, delete on public.validation_survey_contacts to authenticated;
