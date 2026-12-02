-- Orbitta360 — validação com clientes (entrevistas por segmento).
-- Aplique depois de 0001 a 0019, ANTES de publicar o código que usa estas tabelas.
--
-- Três etapas: (1) o líder revisa internamente as dores dos pitches mais fracos; (2) na entrevista, o cliente
-- posiciona os cartões de dor (acontece / não acontece / não sei) e ordena por importância; (3) o cliente reage
-- às combinações de ofertas (jogadas), com os nomes candidatos. Tudo fica por segmento.
--
-- Não guarda nome de cliente: só cargo, tipo e porte da instituição. Leem e escrevem a Diretoria Corporativa e o
-- líder do segmento, mesmo com a versão final travada (é trabalho de campo, não a estratégia). Não altera dados existentes.

-- Etapa 1: revisão das dores dos pitches. NÃO escreve no pitch (o pitch do líder prevalece sobre o do head
-- quando tem conteúdo, então um texto parcial aqui nunca vira pitch por acidente).
create table public.validation_reviews (
  segment_id uuid not null references public.segments (id) on delete cascade,
  offer_id uuid not null references public.offers (id) on delete cascade,
  draft text not null default '' check (length(draft) <= 4000),              -- hipótese de dor, rascunho a revisar
  status text not null default 'pendente' check (status in ('pendente', 'confirmada', 'ajustada', 'descartada')),
  final_text text not null default '' check (length(final_text) <= 4000),    -- a dor como o líder a escreveu
  note text not null default '' check (length(note) <= 1000),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (segment_id, offer_id)
);

-- Cartões de dor: o texto é o que o cliente lê. "roles" e "sources" são de uso interno.
create table public.validation_cards (
  id uuid primary key default gen_random_uuid(),
  segment_id uuid not null references public.segments (id) on delete cascade,
  sort int not null default 0,
  text text not null check (btrim(text) <> '' and length(text) <= 400),
  roles text not null default '' check (length(roles) <= 300),               -- cargos que mais sentem (interno)
  sources text not null default '' check (length(sources) <= 600),           -- pitches que alimentam o cartão (interno)
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index validation_cards_segment on public.validation_cards (segment_id, sort);

-- Combinações (jogadas) a testar. Nomes candidatos em "names" (até 4); o cliente escolhe um ou propõe outro.
create table public.validation_concepts (
  id uuid primary key default gen_random_uuid(),
  segment_id uuid not null references public.segments (id) on delete cascade,
  sort int not null default 0,
  card_id uuid references public.validation_cards (id) on delete set null,   -- cartão do topo que pede esta combinação
  title text not null check (btrim(title) <> '' and length(title) <= 200),
  for_whom text not null default '' check (length(for_whom) <= 400),
  problem text not null default '' check (length(problem) <= 600),
  how_points text not null default '' check (length(how_points) <= 1200),    -- um ponto por linha
  changes text not null default '' check (length(changes) <= 600),
  names text[] not null default '{}' check (cardinality(names) <= 4),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index validation_concepts_segment on public.validation_concepts (segment_id, sort);

-- Entrevistas. Sem nome de cliente nem de instituição.
create table public.validation_interviews (
  id uuid primary key default gen_random_uuid(),
  segment_id uuid not null references public.segments (id) on delete cascade,
  held_on date not null default current_date,
  role text not null default '' check (length(role) <= 120),                 -- cargo do entrevistado
  org_type text not null default '' check (length(org_type) <= 120),         -- hospital, laboratório, operadora...
  org_size text not null default '' check (length(org_size) <= 120),
  status text not null default 'em_andamento' check (status in ('em_andamento', 'concluida')),
  open_notes text not null default '' check (length(open_notes) <= 6000),    -- conversa aberta e aprofundamento
  quotes text not null default '' check (length(quotes) <= 4000),            -- frases literais, uma por linha
  follow_up text not null default '' check (length(follow_up) <= 2000),      -- quem mais ouvir, retorno combinado
  conductor text not null default '' check (length(conductor) <= 200),       -- quem conduziu (nome na data da entrevista)
  conducted_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index validation_interviews_segment on public.validation_interviews (segment_id, held_on desc);

-- Etapa 2: onde o cliente pôs cada cartão e a ordem de importância (rank 1 = o que mais pesa, só em "acontece").
create table public.validation_answers (
  interview_id uuid not null references public.validation_interviews (id) on delete cascade,
  card_id uuid not null references public.validation_cards (id) on delete cascade,
  position text not null check (position in ('acontece', 'nao_acontece', 'nao_sei')),
  rank int check (rank is null or rank >= 1),
  comment text not null default '' check (length(comment) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (interview_id, card_id),
  check (rank is null or position = 'acontece')
);

-- Etapa 3: reação do cliente a cada combinação mostrada.
create table public.validation_reactions (
  interview_id uuid not null references public.validation_interviews (id) on delete cascade,
  concept_id uuid not null references public.validation_concepts (id) on delete cascade,
  makes_sense text check (makes_sense is null or makes_sense in ('sim', 'em_parte', 'nao')),
  buy_mode text check (buy_mode is null or buy_mode in ('junto', 'partes', 'nao_sei')),
  buyer text not null default '' check (length(buyer) <= 400),               -- quem compraria
  barrier text not null default '' check (length(barrier) <= 600),           -- o que impediria
  missing text not null default '' check (length(missing) <= 600),           -- o que falta ou sobra
  preferred_name text not null default '' check (length(preferred_name) <= 200),
  own_name text not null default '' check (length(own_name) <= 200),         -- como o cliente chamaria
  updated_at timestamptz not null default now(),
  primary key (interview_id, concept_id)
);

-- carimbo de quem mudou e quando (a mesma função da estratégia do segmento)
create trigger validation_reviews_guard before insert or update on public.validation_reviews
  for each row execute function public.tg_strategy_guard();
create trigger validation_cards_guard before insert or update on public.validation_cards
  for each row execute function public.tg_strategy_guard();
create trigger validation_concepts_guard before insert or update on public.validation_concepts
  for each row execute function public.tg_strategy_guard();
create trigger validation_interviews_guard before update on public.validation_interviews
  for each row execute function public.tg_strategy_guard();

create trigger audit_validation_reviews after insert or update or delete on public.validation_reviews
  for each row execute function public.audit_trigger();
create trigger audit_validation_cards after insert or update or delete on public.validation_cards
  for each row execute function public.audit_trigger();
create trigger audit_validation_concepts after insert or update or delete on public.validation_concepts
  for each row execute function public.audit_trigger();
create trigger audit_validation_interviews after insert or update or delete on public.validation_interviews
  for each row execute function public.audit_trigger();

alter table public.validation_reviews enable row level security;
alter table public.validation_cards enable row level security;
alter table public.validation_concepts enable row level security;
alter table public.validation_interviews enable row level security;
alter table public.validation_answers enable row level security;
alter table public.validation_reactions enable row level security;

create policy validation_reviews_access on public.validation_reviews for all to authenticated
  using (public.is_admin() or public.is_segment_leader(segment_id))
  with check (public.is_admin() or public.is_segment_leader(segment_id));
create policy validation_cards_access on public.validation_cards for all to authenticated
  using (public.is_admin() or public.is_segment_leader(segment_id))
  with check (public.is_admin() or public.is_segment_leader(segment_id));
create policy validation_concepts_access on public.validation_concepts for all to authenticated
  using (public.is_admin() or public.is_segment_leader(segment_id))
  with check (public.is_admin() or public.is_segment_leader(segment_id));
create policy validation_interviews_access on public.validation_interviews for all to authenticated
  using (public.is_admin() or public.is_segment_leader(segment_id))
  with check (public.is_admin() or public.is_segment_leader(segment_id));

-- respostas e reações seguem o segmento da entrevista; o cartão/combinação precisa ser do mesmo segmento
create policy validation_answers_access on public.validation_answers for all to authenticated
  using (exists (select 1 from public.validation_interviews i where i.id = interview_id
                 and (public.is_admin() or public.is_segment_leader(i.segment_id))))
  with check (exists (select 1 from public.validation_interviews i
                      join public.validation_cards c on c.segment_id = i.segment_id
                      where i.id = interview_id and c.id = card_id
                        and (public.is_admin() or public.is_segment_leader(i.segment_id))));
create policy validation_reactions_access on public.validation_reactions for all to authenticated
  using (exists (select 1 from public.validation_interviews i where i.id = interview_id
                 and (public.is_admin() or public.is_segment_leader(i.segment_id))))
  with check (exists (select 1 from public.validation_interviews i
                      join public.validation_concepts c on c.segment_id = i.segment_id
                      where i.id = interview_id and c.id = concept_id
                        and (public.is_admin() or public.is_segment_leader(i.segment_id))));

revoke all on public.validation_reviews, public.validation_cards, public.validation_concepts,
  public.validation_interviews, public.validation_answers, public.validation_reactions from anon;
revoke all on public.validation_reviews, public.validation_cards, public.validation_concepts,
  public.validation_interviews, public.validation_answers, public.validation_reactions from authenticated;
-- cartões, combinações e revisões não se apagam (desativam-se); entrevistas, respostas e reações sim (entrevista de teste)
grant select, insert, update on public.validation_reviews, public.validation_cards, public.validation_concepts to authenticated;
grant select, insert, update, delete on public.validation_interviews, public.validation_answers, public.validation_reactions to authenticated;
