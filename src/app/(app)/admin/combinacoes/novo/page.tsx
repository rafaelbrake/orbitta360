import { saveConceptForm } from "@/app/actions/validation";
import { Flash } from "@/components/Flash";
import { ConceptForm } from "@/components/forms/ConceptForm";
import { SegmentPicker } from "@/components/SegmentPicker";
import { BackLink, PageHeader } from "@/components/ui";
import { param } from "@/lib/list";
import { requireValidationAccess } from "@/lib/segment-data";
import { loadCards, loadConcepts, loadSegmentOffers } from "@/lib/validation-data";

/** Nova combinação. `?segmento=` escolhe o segmento (com um só segmento, já vem escolhido); `?copiar=` parte de uma combinação existente. */
export default async function NewConceptPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, config, segments } = await requireValidationAccess();
  const segment = segments.find((s) => s.id === param(sp.segmento)) ?? (segments.length === 1 ? segments[0] : undefined);
  const back = <BackLink href={`/admin/combinacoes${segment ? `?segmento=${segment.id}` : ""}`}>Combinações</BackLink>;
  if (!segment) {
    return (
      <div>
        <Flash ok={sp.ok} erro={sp.erro} />
        {back}
        <PageHeader title="Nova combinação" />
        <SegmentPicker segments={segments} noun="a combinação" />
      </div>
    );
  }
  const buCode = new Map(config.bus.map((b) => [b.id, b.code]));
  const [cards, concepts, offers] = await Promise.all([loadCards(supabase, segment.id), loadConcepts(supabase, segment.id, buCode), loadSegmentOffers(supabase, segment.id, buCode)]);
  const source = concepts.find((c) => c.id === param(sp.copiar));
  // a cópia parte do texto e das ofertas da original, mas nasce desativada para não entrar nas entrevistas antes de ser revista
  const copy = source ? { ...source, title: `${source.title} (cópia)`.slice(0, 200), active: false } : undefined;
  const nextSort = Math.max(0, ...concepts.map((c) => c.sort)) + 1;
  return (
    <div className="max-w-4xl">
      <Flash ok={sp.ok} erro={sp.erro} />
      {back}
      <PageHeader title="Nova combinação" subtitle={source ? `Cópia de “${source.title}” · ${segment.name}` : segment.name} />
      <ConceptForm mode="new" action={saveConceptForm} segmentId={segment.id} segmentName={segment.name} concept={copy ? { ...copy, sort: nextSort } : undefined} cards={cards} offers={offers} nextSort={nextSort} cancelHref={`/admin/combinacoes?segmento=${segment.id}`} />
    </div>
  );
}
