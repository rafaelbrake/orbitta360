-- Orbitta360 — validação com clientes: cartão em branco, indicações e modelo comercial.
-- Aplique depois de 0020 a 0023, ANTES de publicar o código que usa estas colunas e tabelas.
--
-- 1) Cartão em branco: o cliente cita uma dor que não estava nos cartões. Ela vira um cartão preso àquela entrevista
--    (interview_id), sempre inativo, então não aparece em outras entrevistas, na pesquisa por link nem no cadastro.
--    O líder decide nos Resultados: promove (vira cartão do segmento) ou descarta.
-- 2) Indicações: pessoas e grupos que o entrevistado indicou ao final da conversa. É o primeiro lugar da validação que
--    guarda NOME e contato; fica em tabela à parte, só para a Diretoria e o líder do segmento.
-- 3) Modelo comercial: como o cliente preferiria contratar, de onde sairia o orçamento e o que aceleraria o fechamento,
--    por combinação (entrevista e pesquisa por link).
-- 4) Cobertura por combinação, para a pesquisa por link também montar um roteiro curto.
-- Não altera dados existentes.

-- 1) cartão em branco
alter table public.validation_cards
  add column interview_id uuid references public.validation_interviews (id) on delete cascade,
  add column dismissed boolean not null default false,
  add constraint validation_cards_blank_inactive check (interview_id is null or active = false);
create index validation_cards_interview on public.validation_cards (interview_id) where interview_id is not null;

-- 3) modelo comercial na reação à combinação
alter table public.validation_reactions
  add column pricing_models text[] not null default '{}'
    check (pricing_models <@ array['assinatura', 'uso', 'projeto', 'resultado', 'licenca', 'outro']::text[]),
  add column budget_sources text[] not null default '{}'
    check (budget_sources <@ array['ti', 'negocio', 'investimento', 'varias', 'outro']::text[]),
  add column depends_on text not null default '' check (length(depends_on) <= 600),     -- "depende de…": a forma de cobrar muda de onde sai a verba
  add column accelerator text not null default '' check (length(accelerator) <= 600);   -- o que aceleraria o fechamento

-- 2) indicações
create table public.validation_referrals (
  id uuid primary key default gen_random_uuid(),
  segment_id uuid not null references public.segments (id) on delete cascade,
  interview_id uuid references public.validation_interviews (id) on delete set null,   -- de quem veio a indicação
  kind text not null check (kind in ('pessoa', 'grupo')),
  name text not null check (btrim(name) <> '' and length(name) <= 200),               -- pessoa, ou nome do grupo (associação, comunidade…)
  role text not null default '' check (length(role) <= 200),                           -- cargo ou área; no grupo, quem reúne
  org text not null default '' check (length(org) <= 200),                              -- instituição; no grupo, o canal (WhatsApp, LinkedIn, evento…)
  contact text not null default '' check (length(contact) <= 300),                     -- e-mail, telefone ou link
  note text not null default '' check (length(note) <= 600),
  may_cite boolean not null default false,                                              -- pode dizer que foi indicado por quem nos indicou
  status text not null default 'indicada' check (status in ('indicada', 'contatada', 'concluida', 'descartada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index validation_referrals_segment on public.validation_referrals (segment_id, created_at desc);
create index validation_referrals_interview on public.validation_referrals (interview_id) where interview_id is not null;

create trigger validation_referrals_guard before insert or update on public.validation_referrals
  for each row execute function public.tg_strategy_guard();
create trigger audit_validation_referrals after insert or update or delete on public.validation_referrals
  for each row execute function public.audit_trigger();

alter table public.validation_referrals enable row level security;
create policy validation_referrals_access on public.validation_referrals for all to authenticated
  using (public.is_admin() or public.is_segment_leader(segment_id))
  with check ((public.is_admin() or public.is_segment_leader(segment_id))
              and (interview_id is null or exists (select 1 from public.validation_interviews i where i.id = interview_id and i.segment_id = validation_referrals.segment_id)));

revoke all on public.validation_referrals from anon;
revoke all on public.validation_referrals from authenticated;
grant select, insert, update, delete on public.validation_referrals to authenticated;

-- 4) reações com resposta por combinação do segmento (entrevistas e pesquisa); security invoker: respeita a RLS
create function public.validation_concept_coverage(p_segment uuid)
returns table (concept_id uuid, reactions bigint)
language sql stable security invoker set search_path = public as $$
  select r.concept_id, count(*)
  from public.validation_reactions r
  join public.validation_concepts c on c.id = r.concept_id
  where c.segment_id = p_segment and r.makes_sense is not null
  group by r.concept_id
$$;
