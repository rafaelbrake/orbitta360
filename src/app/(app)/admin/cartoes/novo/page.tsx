import { saveCardForm } from "@/app/actions/validation";
import { Flash } from "@/components/Flash";
import { CardForm } from "@/components/forms/CardForm";
import { SegmentPicker } from "@/components/SegmentPicker";
import { BackLink, PageHeader } from "@/components/ui";
import { param } from "@/lib/list";
import { requireValidationAccess } from "@/lib/segment-data";
import { loadCards } from "@/lib/validation-data";

export default async function NewCardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, segments } = await requireValidationAccess();
  const segment = segments.find((s) => s.id === param(sp.segmento)) ?? (segments.length === 1 ? segments[0] : undefined);
  const back = <BackLink href={`/admin/cartoes${segment ? `?segmento=${segment.id}` : ""}`}>Cartões de dor</BackLink>;
  if (!segment) {
    return (
      <div>
        <Flash ok={sp.ok} erro={sp.erro} />
        {back}
        <PageHeader title="Novo cartão" />
        <SegmentPicker segments={segments} noun="o cartão" />
      </div>
    );
  }
  const cards = await loadCards(supabase, segment.id);
  const nextSort = Math.max(0, ...cards.map((c) => c.sort)) + 1;
  return (
    <div className="max-w-3xl">
      <Flash ok={sp.ok} erro={sp.erro} />
      {back}
      <PageHeader title="Novo cartão" subtitle={segment.name} />
      <CardForm mode="new" action={saveCardForm} segmentId={segment.id} segmentName={segment.name} nextSort={nextSort} cancelHref={`/admin/cartoes?segmento=${segment.id}`} />
    </div>
  );
}
