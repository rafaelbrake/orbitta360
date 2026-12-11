import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { FocusList } from "@/components/FocusList";
import { Icon } from "@/components/Icon";
import { Notice, PageHeader } from "@/components/ui";
import { loadBuFocus } from "@/lib/bu-focus";
import { requireBuAccess } from "@/lib/data";

/** Pitches das ofertas da BU que estão em Foco: o head revisa o texto que o vendedor vê em cada segmento. */
export default async function FocusPitchesPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { supabase, profile, bu, config } = await requireBuAccess(code);
  const { pitches, error } = await loadBuFocus(supabase, bu.id, config.segments);
  const closed = profile.role === "head" && !config.settings.period_open;

  return (
    <div>
      <PageHeader
        title={<>Pitches Foco <span className="font-normal text-(--ink-3)">· {bu.name}</span></>}
        subtitle="Este é o texto que o vendedor vê em cada segmento. O que você alterar vale na hora."
        actions={<Link href={`/bu/${bu.code}`} className="btn"><Icon name="arrow_back" size={18} />Voltar à BU</Link>}
      />
      {closed && <Notice tone="warn" className="mb-4">O período de preenchimento está fechado: dá para ler, mas não para alterar.</Notice>}
      {error ? (
        <Notice tone="danger">Não foi possível carregar os pitches. Tente de novo; se continuar, avise a Diretoria Corporativa.</Notice>
      ) : pitches.length === 0 ? (
        <div className="card"><EmptyState icon="inventory_2" title="Nenhuma oferta desta BU está em Foco">Quando uma oferta entrar em Foco em algum segmento, o pitch aparece aqui.</EmptyState></div>
      ) : (
        <FocusList code={bu.code} pitches={pitches} />
      )}
    </div>
  );
}
