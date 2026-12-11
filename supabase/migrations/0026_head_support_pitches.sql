-- Orbitta360 — aba Apoio na tela de pitches do head.
-- Aplique depois de 0001 a 0025.
--
-- Devolve os pares segmento × oferta da BU que ficaram em Apoio nas rodadas E têm classificação
-- Alta ou Potencial. A permissão de ler e alterar esses pitches já é a da 0025.
-- Não altera nenhum dado existente.

create function public.bu_support_pitches(p_bu uuid)
returns table (segment_id uuid, offer_id uuid, segment_final boolean)
language sql stable security definer set search_path = public as $$
  select r.segment_id, r.offer_id, public.segment_is_final(r.segment_id)
  from public.round_priorities r
  join public.offers o on o.id = r.offer_id
  join public.segments s on s.id = r.segment_id
  join public.evaluations_scored e on e.offer_id = r.offer_id and e.segment_id = r.segment_id
  where r.level = 'apoio' and e.class_code in ('alta', 'potencial')
    and o.bu_id = p_bu and s.active and public.can_view_bu(p_bu);
$$;

revoke execute on function public.bu_support_pitches(uuid) from public, anon;
grant execute on function public.bu_support_pitches(uuid) to authenticated;
