import Link from "next/link";
import { EmptyState } from "@/components/EmptyState";
import { Flash } from "@/components/Flash";
import { Icon } from "@/components/Icon";
import { ListFilters, type FilterField } from "@/components/ListFilters";
import { Pagination } from "@/components/Pagination";
import { PageHeader } from "@/components/ui";
import { matchesQuery, pageParam, paginate, param } from "@/lib/list";
import { requireValidationAccess } from "@/lib/segment-data";
import { loadCardList } from "@/lib/validation-data";

export default async function CardsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { supabase, segments } = await requireValidationAccess();
  const all = await loadCardList(supabase);
  const name = new Map(segments.map((s) => [s.id, s.name]));
  const f = { q: param(sp.q), segmento: param(sp.segmento), status: param(sp.status) };
  const filtered = all
    .filter((c) => name.has(c.segmentId))
    .filter((c) => matchesQuery(f.q, c.text, c.roles))
    .filter((c) => !f.segmento || c.segmentId === f.segmento)
    .filter((c) => !f.status || (f.status === "ativo" ? c.active : !c.active))
    .sort((a, b) => (name.get(a.segmentId) ?? "").localeCompare(name.get(b.segmentId) ?? "", "pt-BR") || a.sort - b.sort);
  const pg = paginate(filtered, pageParam(sp.page));
  const fields: FilterField[] = [
    { type: "search", name: "q", placeholder: "Texto ou cargo" },
    { type: "select", name: "segmento", label: "Segmento", options: segments.map((s) => ({ value: s.id, label: s.name })) },
    { type: "select", name: "status", label: "Situação", allLabel: "Todos", options: [{ value: "ativo", label: "Ativos" }, { value: "inativo", label: "Desativados" }] },
  ];
  const novo = `/admin/cartoes/novo${f.segmento ? `?segmento=${f.segmento}` : ""}`;

  return (
    <div>
      <Flash ok={sp.ok} erro={sp.erro} />
      <PageHeader
        title="Cartões de dor"
        subtitle="As dores que o cliente separa em “acontece”, “não acontece” e “não sei” e ordena por importância nas entrevistas."
        actions={<Link href={novo} className="btn btn-primary"><Icon name="add" size={18} />Novo cartão</Link>}
      />
      <ListFilters fields={fields} total={filtered.length} noun={["cartão", "cartões"]} />
      {pg.total === 0 ? (
        <div className="card"><EmptyState icon="assignment" title="Nenhum cartão encontrado">Ajuste os filtros ou cadastre um cartão.</EmptyState></div>
      ) : (
        <div className="table-wrap">
          <table className="min-w-[44rem]">
            <thead><tr><th className="th w-16">Ordem</th><th className="th">Cartão</th><th className="th">Segmento</th><th className="th">Cargos</th><th className="th">Entrevistas</th><th className="th">Situação</th><th className="th col-actions w-32"></th></tr></thead>
            <tbody>
              {pg.items.map((c) => (
                <tr key={c.id} className={c.active ? "" : "opacity-70"}>
                  <td className="td tabular-nums text-(--ink-3)">{c.sort}</td>
                  <td className="td max-w-md"><Link href={`/admin/cartoes/${c.id}`} className="font-semibold text-(--forest) hover:underline">{c.text}</Link></td>
                  <td className="td text-sm">{name.get(c.segmentId)}</td>
                  <td className="td text-sm">{c.roles || "—"}</td>
                  <td className="td text-sm">{c.usedIn > 0 ? <>usado em <b>{c.usedIn}</b></> : <span className="text-(--ink-3)">ainda não usado</span>}</td>
                  <td className="td"><span className={`badge ${c.active ? "bg-(--brand-100) text-(--brand-800)" : "bg-slate-200 text-slate-700"}`}>{c.active ? "Ativo" : "Desativado"}</span></td>
                  <td className="td col-actions text-right"><Link href={`/admin/cartoes/${c.id}`} className="btn btn-sm"><Icon name="edit" size={16} />Ver / editar</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination {...pg} basePath="/admin/cartoes" params={f} />
    </div>
  );
}
