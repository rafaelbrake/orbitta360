import { notFound } from "next/navigation";
import { deleteCardForm, saveCardForm } from "@/app/actions/validation";
import { DeleteItemBox } from "@/components/DeleteItemBox";
import { Flash } from "@/components/Flash";
import { CardForm } from "@/components/forms/CardForm";
import { BackLink, PageHeader } from "@/components/ui";
import { requireValidationAccess } from "@/lib/segment-data";
import { loadCards, loadItemUsage } from "@/lib/validation-data";

export default async function CardDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, segments } = await requireValidationAccess();
  const row = /^[0-9a-f-]{36}$/i.test(id) ? (await supabase.from("validation_cards").select("segment_id").eq("id", id).maybeSingle()).data : null;
  const segment = segments.find((s) => s.id === row?.segment_id);
  if (!segment) notFound();
  const [cards, usedIn] = await Promise.all([loadCards(supabase, segment.id), loadItemUsage(supabase, "card", id)]);
  const card = cards.find((c) => c.id === id);
  if (!card) notFound();
  const list = `/admin/cartoes?segmento=${segment.id}`;
  const short = card.text.length > 80 ? `${card.text.slice(0, 80)}…` : card.text;
  return (
    <div className="max-w-3xl">
      <Flash ok={sp.ok} erro={sp.erro} />
      <BackLink href={list}>Cartões de dor</BackLink>
      <PageHeader title={short} subtitle={segment.name}>
        <span className={`badge ${card.active ? "bg-(--brand-100) text-(--brand-800)" : "bg-slate-200 text-slate-700"}`}>{card.active ? "Ativo" : "Desativado"}</span>
      </PageHeader>
      <CardForm mode="edit" action={saveCardForm} segmentId={segment.id} segmentName={segment.name} card={card} nextSort={card.sort} cancelHref={list} />
      <DeleteItemBox action={deleteCardForm} segmentId={segment.id} id={id} usedIn={usedIn} noun="cartão" title={short} />
    </div>
  );
}
