import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { Flash } from "@/components/Flash";
import { Icon } from "@/components/Icon";
import { ListFilters, type FilterField } from "@/components/ListFilters";
import { Pagination } from "@/components/Pagination";
import { PageHeader } from "@/components/ui";
import { matchesQuery, pageParam, paginate, param } from "@/lib/list";
import { requireValidationAccess } from "@/lib/segment-data";
import { loadConceptList } from "@/lib/validation-data";

export default async function ConceptsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, segments } = await requireValidationAccess();
  const all = await loadConceptList(supabase);
  const name = new Map(segments.map((s) => [s.id, s.name]));
  const mine = all.filter((c) => name.has(c.segmentId));
  const f = { q: param(sp.q), segmento: param(sp.segmento), status: param(sp.status) };
  const filtered = mine
    .filter((c) => matchesQuery(f.q, c.title, c.forWhom))
    .filter((c) => !f.segmento || c.segmentId === f.segmento)
    .filter((c) => !f.status || (f.status === "ativo" ? c.active : !c.active))
    .sort((a, b) => (name.get(a.segmentId) ?? "").localeCompare(name.get(b.segmentId) ?? "", "pt-BR") || a.sort - b.sort);
  const pg = paginate(filtered, pageParam(sp.page));
  const fields: FilterField[] = [
    { type: "search", name: "q", placeholder: "Título ou para quem" },
    { type: "select", name: "segmento", label: "Segmento", options: segments.map((s) => ({ value: s.id, label: s.name })) },
    { type: "select", name: "status", label: "Situação", allLabel: "Todas", options: [{ value: "ativo", label: "Ativas" }, { value: "inativo", label: "Desativadas" }] },
  ];
  const novo = `/admin/combinacoes/novo${f.segmento ? `?segmento=${f.segmento}` : ""}`;

  return (
    <div>
      <Flash ok={sp.ok} erro={sp.erro} />
      <PageHeader
        title="Combinações"
        subtitle="Combinações de ofertas que o cliente avalia nas entrevistas de validação: crie, altere, reordene e exclua antes e depois de entrevistar."
        actions={<Link href={novo} className="btn btn-primary"><Icon name="add" size={18} />Nova combinação</Link>}
      />
      <ListFilters fields={fields} total={filtered.length} noun={["combinação", "combinações"]} />
      {pg.total === 0 ? (
        <div className="card"><EmptyState icon="compare_arrows" title="Nenhuma combinação encontrada">Ajuste os filtros ou cadastre uma combinação.</EmptyState></div>
      ) : (
        <div className="table-wrap">
          <table className="min-w-[44rem]">
            <thead><tr><th className="th w-16">Ordem</th><th className="th">Combinação</th><th className="th">Segmento</th><th className="th">Ofertas</th><th className="th">Entrevistas</th><th className="th">Situação</th><th className="th col-actions w-32"></th></tr></thead>
            <tbody>
              {pg.items.map((c) => (
                <tr key={c.id} className={c.active ? "" : "opacity-70"}>
                  <td className="td tabular-nums text-(--ink-3)">{c.sort}</td>
                  <td className="td"><Link href={`/admin/combinacoes/${c.id}`} className="font-semibold text-(--forest) hover:underline">{c.title}</Link>{c.forWhom && <div className="max-w-md truncate text-xs text-(--ink-3)">{c.forWhom}</div>}</td>
                  <td className="td text-sm">{name.get(c.segmentId)}</td>
                  <td className="td tabular-nums">{c.offers}</td>
                  <td className="td text-sm">{c.usedIn > 0 ? <>usada em <b>{c.usedIn}</b></> : <span className="text-(--ink-3)">ainda não usada</span>}</td>
                  <td className="td"><span className={`badge ${c.active ? "bg-(--brand-100) text-(--brand-800)" : "bg-slate-200 text-slate-700"}`}>{c.active ? "Ativa" : "Desativada"}</span></td>
                  <td className="td col-actions text-right"><Link href={`/admin/combinacoes/${c.id}`} className="btn btn-sm"><Icon name="edit" size={16} />Ver / editar</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination {...pg} basePath="/admin/combinacoes" params={f} />
    </div>
  );
}
