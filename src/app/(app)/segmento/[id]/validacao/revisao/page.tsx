import { Flash } from "@/components/Flash";
import { ValidationReview } from "@/components/ValidationReview";
import { BackLink, Notice, PageHeader } from "@/components/ui";
import { requireSegmentAccess } from "@/lib/segment-data";
import { loadReviewRows } from "@/lib/validation-data";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Etapa 1 (interna): o líder revisa as dores dos pitches mais fracos antes de levar o tema ao cliente. */
export default async function RevisaoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, config, segment } = await requireSegmentAccess(id);
  const rows = await loadReviewRows(supabase, id, new Map(config.bus.map((b) => [b.id, b.code])));

  return (
    <div>
      <Flash ok={sp.ok} erro={sp.erro} />
      <BackLink href={`/segmento/${id}/validacao`}>Validação com clientes</BackLink>
      <PageHeader title={`Etapa 1 · Revisar as dores · ${segment.name}`} subtitle="Dores genéricas ou de uma linha ficam fracas na conversa com o cliente. Escreva aqui como o segmento as vê; o texto do pitch não é alterado." />
      <Notice tone="info" className="mb-4">A faixa vem do critério “Dor e alvo” da nota do pitch. A <b>faixa C</b> é a que mais precisa de revisão antes das entrevistas. Confirme a dor, ajuste com o seu texto ou descarte.</Notice>
      <ValidationReview segmentId={id} rows={rows} />
    </div>
  );
}
