-- Orbitta360 — ofertas de cada combinação na validação com clientes.
-- Aplique depois de 0020, ANTES de publicar o código que usa as tabelas.
--
-- Cada combinação passa a listar as ofertas que a compõem (porta de entrada e complementos), e o cliente reage
-- a cada uma: faz sentido no pacote, tiraria ou não sabe, e quem decide a compra daquela oferta.
-- Na reação à combinação entra também se a decisão é da mesma pessoa ou de pessoas diferentes.
-- Mesmas permissões da 0020 (Diretoria e líder do segmento). Não altera dados existentes.

create table public.validation_concept_offers (
  concept_id uuid not null references public.validation_concepts (id) on delete cascade,
  offer_id uuid not null references public.offers (id) on delete cascade,
  segment_id uuid not null references public.segments (id) on delete cascade,
  role text not null default 'complemento' check (role in ('entrada', 'complemento')),
  label text not null default '' check (length(label) <= 200),      -- nome para o cliente (vazio: o nome da oferta)
  blurb text not null default '' check (length(blurb) <= 400),      -- uma linha em palavras do cliente (vazio: a descrição da oferta)
  sort int not null default 0,
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (concept_id, offer_id)
);
create index validation_concept_offers_segment on public.validation_concept_offers (segment_id);

create table public.validation_offer_reactions (
  interview_id uuid not null references public.validation_interviews (id) on delete cascade,
  concept_id uuid not null,
  offer_id uuid not null,
  verdict text check (verdict is null or verdict in ('faz_sentido', 'tirar', 'nao_sei')),
  decider text not null default '' check (length(decider) <= 300),  -- quem decide a compra desta oferta
  note text not null default '' check (length(note) <= 600),
  updated_at timestamptz not null default now(),
  primary key (interview_id, concept_id, offer_id),
  foreign key (concept_id, offer_id) references public.validation_concept_offers (concept_id, offer_id) on delete cascade
);

alter table public.validation_reactions
  add column same_decider text check (same_decider is null or same_decider in ('mesma', 'diferentes', 'nao_sei'));

create trigger validation_concept_offers_guard before insert or update on public.validation_concept_offers
  for each row execute function public.tg_strategy_guard();
create trigger audit_validation_concept_offers after insert or update or delete on public.validation_concept_offers
  for each row execute function public.audit_trigger();

alter table public.validation_concept_offers enable row level security;
alter table public.validation_offer_reactions enable row level security;

-- a oferta ligada à combinação precisa ser da combinação do mesmo segmento
create policy validation_concept_offers_access on public.validation_concept_offers for all to authenticated
  using (public.is_admin() or public.is_segment_leader(segment_id))
  with check ((public.is_admin() or public.is_segment_leader(segment_id))
              and exists (select 1 from public.validation_concepts c where c.id = concept_id and c.segment_id = validation_concept_offers.segment_id));
create policy validation_offer_reactions_access on public.validation_offer_reactions for all to authenticated
  using (exists (select 1 from public.validation_interviews i where i.id = interview_id
                 and (public.is_admin() or public.is_segment_leader(i.segment_id))))
  with check (exists (select 1 from public.validation_interviews i
                      join public.validation_concept_offers o on o.segment_id = i.segment_id
                      where i.id = interview_id and o.concept_id = validation_offer_reactions.concept_id and o.offer_id = validation_offer_reactions.offer_id
                        and (public.is_admin() or public.is_segment_leader(i.segment_id))));

revoke all on public.validation_concept_offers, public.validation_offer_reactions from anon;
revoke all on public.validation_concept_offers, public.validation_offer_reactions from authenticated;
-- as ofertas de uma combinação não se apagam (desativam-se); as reações seguem a entrevista
grant select, insert, update on public.validation_concept_offers to authenticated;
grant select, insert, update, delete on public.validation_offer_reactions to authenticated;
