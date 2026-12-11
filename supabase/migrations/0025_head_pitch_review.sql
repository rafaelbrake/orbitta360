-- Orbitta360 — o head revisa o pitch que vai para o vendedor, sem depender do líder do segmento.
-- Aplique depois de 0001 a 0024.
--
-- O book usa a versão do segmento (`segment_pitches`) quando ela existe, e até aqui só o líder do segmento
-- e a Diretoria Corporativa a viam. Passa a poder também o head da BU, SÓ nas ofertas da própria BU:
-- lê, cria e altera (não apaga), com o período aberto e enquanto a versão do segmento não for final.
-- O envio da BU não trava esta revisão. Cada alteração continua registrada na auditoria.
-- O head também passa a ler a nota dos pitches das suas ofertas.
-- Não altera nenhum dado existente.

create function public.is_offer_head(p_offer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.offers o
    join public.user_bus ub on ub.bu_id = o.bu_id
    join public.profiles p on p.id = ub.user_id
    where o.id = p_offer and ub.user_id = auth.uid() and p.active and p.role = 'head'
  );
$$;

create function public.head_pitch_editable(p_segment uuid, p_offer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_offer_head(p_offer) and public.period_open() and not public.segment_is_final(p_segment);
$$;

create policy segment_pitches_head_read on public.segment_pitches for select to authenticated
  using (public.is_offer_head(offer_id));
create policy segment_pitches_head_insert on public.segment_pitches for insert to authenticated
  with check (public.head_pitch_editable(segment_id, offer_id));
create policy segment_pitches_head_update on public.segment_pitches for update to authenticated
  using (public.head_pitch_editable(segment_id, offer_id))
  with check (public.head_pitch_editable(segment_id, offer_id));

create policy pitch_scores_head_read on public.pitch_scores for select to authenticated
  using (public.is_offer_head(offer_id));

-- Pares segmento × oferta da BU marcados como Foco nas rodadas. Devolve só isso: as anotações da reunião
-- continuam visíveis apenas para o líder e a Diretoria.
create function public.bu_focus_pitches(p_bu uuid)
returns table (segment_id uuid, offer_id uuid, segment_final boolean)
language sql stable security definer set search_path = public as $$
  select r.segment_id, r.offer_id, public.segment_is_final(r.segment_id)
  from public.round_priorities r
  join public.offers o on o.id = r.offer_id
  join public.segments s on s.id = r.segment_id
  where r.level = 'foco' and o.bu_id = p_bu and s.active and public.can_view_bu(p_bu);
$$;

revoke execute on function public.is_offer_head(uuid), public.head_pitch_editable(uuid, uuid), public.bu_focus_pitches(uuid) from public, anon;
grant execute on function public.is_offer_head(uuid), public.head_pitch_editable(uuid, uuid), public.bu_focus_pitches(uuid) to authenticated;
