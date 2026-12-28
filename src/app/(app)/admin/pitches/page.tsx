import Link from "next/link";
import { StatTile } from "@/components/StatTile";
import { Notice, PageHeader } from "@/components/ui";
import { FOCUS_STATUS, focusStatus, headEdits, loadBuFocus } from "@/lib/bu-focus";
import { fmtDateTime, loadConfig } from "@/lib/data";
import { scoreTotal } from "@/lib/pitch-score";
import { requireProfile } from "@/lib/session";

const RECENT = 30;

/** Acompanhamento, pelos administradores, da revisão dos pitches Foco de todas as BUs. */
export default async function AdminPitchesPage() {
  const { supabase } = await requireProfile("admin");
  const config = await loadConfig(supabase);
  const bus = config.bus.filter((b) => b.active);
  const [links, profiles, ...lists] = await Promise.all([
    supabase.from("user_bus").select("user_id,bu_id"),
    supabase.from("profiles").select("id,full_name,email,role"),
    ...bus.map((b) => loadBuFocus(supabase, b.id, config.segments, "foco")),
  ] as const);
  const people = new Map(((profiles.data ?? []) as { id: string; full_name: string | null; email: string; role: string }[]).map((p) => [p.id, p]));
  const nameOf = (id: string) => people.get(id)?.full_name || people.get(id)?.email || "–";

  const rows = bus.map((b, i) => {
    const { pitches, error } = lists[i] as Awaited<ReturnType<typeof loadBuFocus>>;
    const heads = ((links.data ?? []) as { user_id: string; bu_id: string }[])
      .filter((l) => l.bu_id === b.id && people.get(l.user_id)?.role === "head")
      .map((l) => l.user_id);
    const edits = headEdits(pitches, new Set(heads));
    const count = (status: string) => pitches.filter((p) => focusStatus(p) === status).length;
    return { b, pitches, error, heads, edits, ready: count("pronto"), changed: count("alterado") };
  });

  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((n, r) => n + f(r), 0);
  const total = sum((r) => r.pitches.length);
  const recent = rows.flatMap((r) => r.edits.map((e) => ({ ...e, bu: r.b }))).sort((a, b) => b.at.localeCompare(a.at));
  const failed = rows.some((r) => r.error) || !!links.error || !!profiles.error;

  return (
    <div>
      <PageHeader title="Pitches Foco" subtitle="Acompanhe a revisão dos heads. Abra uma BU para ver e ajustar os pitches." />
      {failed && <Notice tone="danger" className="mb-4">Parte dos dados não carregou. Recarregue a página.</Notice>}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon="list_alt" label="Pitches em Foco" value={total} hint={`${rows.filter((r) => r.pitches.length).length} BUs`} />
        <StatTile icon="edit" label="Alterados pelos heads" value={recent.length} hint={total ? `${Math.round((recent.length / total) * 100)}% do Foco` : undefined} />
        <StatTile icon="schedule" label="Aguardando nova nota" value={sum((r) => r.changed)} hint="Texto mudou depois da avaliação" />
        <StatTile icon="task_alt" label="Prontos" value={sum((r) => r.ready)} hint="Nota 80 ou mais, sem alerta" />
      </div>

      <h2 className="mb-2">Por BU</h2>
      <div className="table-wrap mb-8">
        <table className="min-w-[46rem]">
          <thead>
            <tr><th className="th">BU</th><th className="th">Head</th><th className="th text-right">Em Foco</th><th className="th text-right">Alterados pelo head</th><th className="th text-right">Prontos</th><th className="th">Última alteração</th><th className="th"><span className="sr-only">Abrir</span></th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.b.id}>
                <td className="td"><b>{r.b.code}</b> · {r.b.name}</td>
                <td className="td">{r.heads.map(nameOf).join(", ") || <span className="text-(--ink-3)">sem head</span>}</td>
                <td className="td text-right tabular-nums">{r.pitches.length}</td>
                <td className="td text-right tabular-nums">{r.edits.length}</td>
                <td className="td text-right tabular-nums">{r.ready}</td>
                <td className="td whitespace-nowrap">{r.edits[0] ? fmtDateTime(r.edits[0].at) : <span className="text-(--ink-3)">nenhuma</span>}</td>
                <td className="td text-right">{r.pitches.length > 0 && <Link href={`/bu/${r.b.code}/foco`} className="btn btn-sm">Abrir</Link>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mb-2">Últimas alterações dos heads</h2>
      {recent.length === 0 ? (
        <p className="card text-sm text-(--ink-3)">Nenhum pitch em Foco foi alterado por um head até agora.</p>
      ) : (
        <div className="table-wrap">
          <table className="min-w-[48rem]">
            <thead>
              <tr><th className="th">Quando</th><th className="th">Pitch</th><th className="th">BU</th><th className="th">Quem</th><th className="th text-right">Oferta</th><th className="th text-right">Pitch</th><th className="th">Situação</th></tr>
            </thead>
            <tbody>
              {recent.slice(0, RECENT).map(({ pitch: p, at, by, bu }) => {
                const status = focusStatus(p);
                return (
                  <tr key={`${p.segmentId}:${p.offerId}`}>
                    <td className="td whitespace-nowrap">{fmtDateTime(at)}</td>
                    <td className="td"><Link href={`/bu/${bu.code}/foco/${p.offerId}/${p.segmentId}`} className="font-semibold text-(--forest) underline">{p.offerName}</Link><span className="block text-xs text-(--ink-3)">{p.segmentName}</span></td>
                    <td className="td">{bu.code}</td>
                    <td className="td">{nameOf(by)}</td>
                    <td className="td text-right tabular-nums">{p.offerScore ?? "–"}</td>
                    <td className="td text-right tabular-nums">{p.score ? scoreTotal(p.score.levels) : "–"}</td>
                    <td className="td"><span className={`badge ${FOCUS_STATUS[status].style}`}>{FOCUS_STATUS[status].label}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {recent.length > RECENT && <p className="px-3 py-2 text-xs text-(--ink-3)">Mostrando as {RECENT} mais recentes de {recent.length}. As demais aparecem na tela de cada BU.</p>}
        </div>
      )}
    </div>
  );
}
