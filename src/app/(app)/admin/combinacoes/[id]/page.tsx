import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteConceptForm, saveConceptForm } from "@/app/actions/validation";
import { DeleteItemBox } from "@/components/DeleteItemBox";
import { Flash } from "@/components/Flash";
import { ConceptForm } from "@/components/forms/ConceptForm";
import { Icon } from "@/components/Icon";
import { BackLink, PageHeader } from "@/components/ui";
import { requireValidationAccess } from "@/lib/segment-data";
import { loadCards, loadConcepts, loadItemUsage, loadSegmentOffers } from "@/lib/validation-data";

export default async function ConceptDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, config, segments } = await requireValidationAccess();
  const row = /^[0-9a-f-]{36}$/i.test(id) ? (await supabase.from("validation_concepts").select("segment_id").eq("id", id).maybeSingle()).data : null;
  const segment = segments.find((s) => s.id === row?.segment_id);
  if (!segment) notFound();
  const buCode = new Map(config.bus.map((b) => [b.id, b.code]));
  const [cards, concepts, offers, usedIn] = await Promise.all([loadCards(supabase, segment.id), loadConcepts(supabase, segment.id, buCode), loadSegmentOffers(supabase, segment.id, buCode), loadItemUsage(supabase, "concept", id)]);
  const concept = concepts.find((c) => c.id === id);
  if (!concept) notFound();
  const list = `/admin/combinacoes?segmento=${segment.id}`;
  return (
    <div className="max-w-4xl">
      <Flash ok={sp.ok} erro={sp.erro} />
      <BackLink href={list}>Combinações</BackLink>
      <PageHeader title={concept.title} subtitle={segment.name}>
        <span className={`badge ${concept.active ? "bg-(--brand-100) text-(--brand-800)" : "bg-slate-200 text-slate-700"}`}>{concept.active ? "Ativa" : "Desativada"}</span>
        <Link href={`/admin/combinacoes/novo?segmento=${segment.id}&copiar=${id}`} className="btn"><Icon name="content_copy" size={16} />Duplicar</Link>
      </PageHeader>
      <ConceptForm mode="edit" action={saveConceptForm} segmentId={segment.id} segmentName={segment.name} concept={concept} id={id} cards={cards} offers={offers} nextSort={concept.sort} cancelHref={list} />
      <DeleteItemBox action={deleteConceptForm} segmentId={segment.id} id={id} usedIn={usedIn} noun="combinação" title={concept.title} />
    </div>
  );
}
