import { Flash } from "@/components/Flash";
import { ValidationMaterial } from "@/components/ValidationMaterial";
import { BackLink, PageHeader } from "@/components/ui";
import { requireSegmentAccess } from "@/lib/segment-data";
import { loadCards, loadConcepts, loadSegmentOffers } from "@/lib/validation-data";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Material das entrevistas: cartões de dor e combinações do segmento. */
export default async function MaterialPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, config, segment } = await requireSegmentAccess(id);
  const buCode = new Map(config.bus.map((b) => [b.id, b.code]));
  const [cards, concepts, offers] = await Promise.all([loadCards(supabase, id), loadConcepts(supabase, id, buCode), loadSegmentOffers(supabase, id, buCode)]);
  return (
    <div>
      <Flash ok={sp.ok} erro={sp.erro} />
      <BackLink href={`/segmento/${id}/validacao`}>Validação com clientes</BackLink>
      <PageHeader title={`Cartões e combinações · ${segment.name}`} subtitle="O que o cliente vê nas entrevistas. Mudanças valem para as próximas entrevistas; as respostas já dadas ficam como estão." />
      <ValidationMaterial segmentId={id} cards={cards} concepts={concepts} offers={offers} />
    </div>
  );
}
