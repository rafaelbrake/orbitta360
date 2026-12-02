-- Orbitta360 — excluir cartões de dor e combinações que ainda não foram usadas em entrevista.
-- Aplique depois de 0021, ANTES de publicar o código que usa a exclusão.
--
-- Até aqui cartões e combinações só podiam ser desativados. Agora o líder e a Diretoria também podem excluir,
-- mas só enquanto nenhuma entrevista tiver resposta ou reação neles: depois disso o banco recusa (as respostas
-- dos clientes não se perdem por engano) e resta desativar, que tira o item das próximas entrevistas.
-- Não altera dados existentes.

create function public.tg_validation_card_in_use() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.validation_answers where card_id = old.id) then
    raise exception 'Este cartão já tem respostas de entrevistas. Desative-o em vez de excluir.' using errcode = '23503';
  end if;
  return old;
end;
$$;

create function public.tg_validation_concept_in_use() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.validation_reactions where concept_id = old.id)
     or exists (select 1 from public.validation_offer_reactions where concept_id = old.id) then
    raise exception 'Esta combinação já tem reações de entrevistas. Desative-a em vez de excluir.' using errcode = '23503';
  end if;
  return old;
end;
$$;

create trigger validation_cards_in_use before delete on public.validation_cards
  for each row execute function public.tg_validation_card_in_use();
create trigger validation_concepts_in_use before delete on public.validation_concepts
  for each row execute function public.tg_validation_concept_in_use();

revoke execute on function public.tg_validation_card_in_use(), public.tg_validation_concept_in_use() from public, anon, authenticated;

-- a política de acesso já cobre exclusão para a Diretoria e o líder do segmento; faltava só a permissão da tabela
grant delete on public.validation_cards, public.validation_concepts to authenticated;
