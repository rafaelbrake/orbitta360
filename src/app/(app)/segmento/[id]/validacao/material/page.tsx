import { Flash } from "@/components/Flash";
import { ValidationMaterial } from "@/components/ValidationMaterial";
import { BackLink, PageHeader } from "@/components/ui";
import { requireSegmentAccess } from "@/lib/segment-data";
import { loadCards, loadConcepts } from "@/lib/validation-data";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Material das entrevistas: cartões de dor e combinações do segmento. */
export default async function MaterialPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, segment } = await requireSegmentAccess(id);
  const [cards, concepts] = await Promise.all([loadCards(supabase, id), loadConcepts(supabase, id)]);
  return (
    <div>
      <Flash ok={sp.ok} erro={sp.erro} />
      <BackLink href={`/segmento/${id}/validacao`}>Validação com clientes</BackLink>
      <PageHeader title={`Cartões e combinações · ${segment.name}`} subtitle="O que o cliente vê nas entrevistas. Mudanças valem para as próximas entrevistas; as respostas já dadas ficam como estão." />
      <ValidationMaterial segmentId={id} cards={cards} concepts={concepts} />
    </div>
  );
}
