import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { FocusList } from "@/components/FocusList";
import { Icon } from "@/components/Icon";
import { Notice, PageHeader, Tabs } from "@/components/ui";
import { loadBuFocus } from "@/lib/bu-focus";
import { requireBuAccess } from "@/lib/data";

type SP = Promise<Record<string, string | string[] | undefined>>;

/**
 * Pitches da BU que o head revisa: o texto que o vendedor vê em cada segmento.
 * Aba Foco (a prioridade) e aba Apoio (só o que tem classificação Alta ou Potencial).
 */
export default async function FocusPitchesPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: SP }) {
  const { code } = await params;
  const tab = (await searchParams).aba === "apoio" ? "apoio" : "foco";
  const { supabase, profile, bu, config } = await requireBuAccess(code);
  const [foco, apoio] = await Promise.all([loadBuFocus(supabase, bu.id, config.segments, "foco"), loadBuFocus(supabase, bu.id, config.segments, "apoio")]);
  const { pitches, error } = tab === "apoio" ? apoio : foco;
  const closed = profile.role === "head" && !config.settings.period_open;
  const count = (l: typeof foco) => (l.error ? "" : ` (${l.pitches.length})`);

  return (
    <div>
      <PageHeader
        title={<>Pitches Foco <span className="font-normal text-(--ink-3)">· {bu.name}</span></>}
        subtitle="Este é o texto que o vendedor vê em cada segmento. O que você alterar vale na hora."
        actions={
          <div className="flex flex-wrap gap-2">
            {pitches.length > 0 && <Link href={`/imprimir/pitches/${bu.code}?aba=${tab}`} className="btn" prefetch={false}><Icon name="download" size={18} />Exportar PDF</Link>}
            {profile.role === "admin" && <Link href="/admin/pitches" className="btn"><Icon name="list_alt" size={18} />Todas as BUs</Link>}
            <Link href={`/bu/${bu.code}`} className="btn"><Icon name="arrow_back" size={18} />Voltar à BU</Link>
          </div>
        }
      />
      <Tabs
        current={tab}
        items={[
          { key: "foco", label: `Foco${count(foco)}`, href: `/bu/${bu.code}/foco` },
          { key: "apoio", label: `Apoio${count(apoio)}`, href: `/bu/${bu.code}/foco?aba=apoio` },
        ]}
      />
      {closed && <Notice tone="warn" className="mb-4">O período de preenchimento está fechado: dá para ler, mas não para alterar.</Notice>}
      {tab === "apoio" && <Notice tone="info" className="mb-4">Ofertas em Apoio com classificação Alta ou Potencial. Revise primeiro as de Foco.</Notice>}
      {error ? (
        <Notice tone="danger">Não foi possível carregar os pitches. Tente de novo; se continuar, avise a Diretoria Corporativa.</Notice>
      ) : pitches.length === 0 ? (
        <div className="card">
          <EmptyState icon="inventory_2" title={tab === "apoio" ? "Nenhuma oferta de Apoio com classificação Alta ou Potencial" : "Nenhuma oferta desta BU está em Foco"}>
            Quando uma oferta entrar nesta lista em algum segmento, o pitch aparece aqui.
          </EmptyState>
        </div>
      ) : (
        <FocusList code={bu.code} pitches={pitches} bands={config.bands} listName={tab === "apoio" ? "Apoio" : "Foco"} />
      )}
    </div>
  );
}
