import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { PitchBody } from "@/components/PitchPrintBody";
import { PrintButton } from "@/components/PrintButton";
import { effectivePitch } from "@/lib/book";
import { FOCUS_STATUS, focusStatus, loadBuFocus, selectPrintPitches, type FocusPitch } from "@/lib/bu-focus";
import { fmtDate, requireBuAccess } from "@/lib/data";
import { ALERT_LABEL, CRITERIA, pointsOf, scoreTotal } from "@/lib/pitch-score";

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ aba?: string; oferta?: string; segmento?: string }> };

// o navegador usa o título como nome do arquivo PDF
export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ code }, q] = await Promise.all([params, searchParams]);
  const what = q.oferta ? "Pitch" : `Pitches ${q.aba === "apoio" ? "Apoio" : "Foco"}`;
  return { title: { absolute: `${what} ${code.toUpperCase()} ${new Date().toISOString().slice(0, 10)}` } };
}

function Score({ p, reasons }: { p: FocusPitch; reasons: boolean }) {
  const s = p.score;
  if (!s) return <p className="mb-4 text-[13px] text-(--ink-3)">Este pitch ainda não foi avaliado.</p>;
  return (
    <section className="mb-5 space-y-2 rounded-lg border border-(--line) p-3 text-[12.5px]">
      <p className="text-[15px]"><b className="text-2xl tabular-nums text-(--forest)">{scoreTotal(s.levels)}</b> de 100 · {FOCUS_STATUS[focusStatus(p)].label}</p>
      {s.stale && <p className="font-semibold text-amber-900">O pitch mudou depois desta avaliação: a nota é do texto anterior.</p>}
      <table className="w-full border-collapse">
        <tbody>
          {CRITERIA.map((c) => (
            <tr key={c.key} className="border-b border-(--line) align-top">
              <td className="whitespace-nowrap py-1 pr-3 font-semibold">{c.label}</td>
              <td className="whitespace-nowrap pr-3 tabular-nums">{pointsOf(c.key, s.levels[c.key])} de {c.max}</td>
              <td className="w-full text-(--ink-2)">{reasons ? (s.reasons[c.key] ?? "") : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {s.alerts.length > 0 && <ul className="text-red-900">{s.alerts.map((a, i) => <li key={i}><b>{ALERT_LABEL[a.tipo]}:</b> {a.texto}</li>)}</ul>}
      {s.improvements.length > 0 && (
        <div><b>O que melhorar</b><ol className="ml-4 list-decimal">{s.improvements.map((x, i) => <li key={i}>{x}</li>)}</ol></div>
      )}
    </section>
  );
}

/** Pitches do head em página de impressão (A4). ?aba=foco|apoio imprime a lista; ?oferta=&segmento=, um pitch só. */
export default async function PrintPitchesPage({ params, searchParams }: Props) {
  const [{ code }, q] = await Promise.all([params, searchParams]);
  const { supabase, bu, config } = await requireBuAccess(code);
  const [foco, apoio] = await Promise.all([loadBuFocus(supabase, bu.id, config.segments, "foco"), loadBuFocus(supabase, bu.id, config.segments, "apoio")]);
  const failed = foco.error || apoio.error;
  const { list, single, pitches } = selectPrintPitches(foco.pitches, apoio.pitches, q);
  if (!failed && single && pitches.length === 0) notFound();
  const back = single && pitches[0]
    ? `/bu/${bu.code}/foco/${pitches[0].offerId}/${pitches[0].segmentId}`
    : `/bu/${bu.code}/foco${list === "Apoio" ? "?aba=apoio" : ""}`;
  const today = fmtDate(new Date().toISOString());

  return (
    <div className="mx-auto max-w-[210mm] bg-white px-6 py-6 text-(--ink) print:max-w-none print:p-0">
      {/* barra de ações: não sai na impressão */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-(--line) bg-(--brand-50) p-3 print:hidden">
        {!failed && pitches.length > 0 && <PrintButton auto />}
        <Link href={back} className="btn"><Icon name="arrow_back" size={18} />Voltar</Link>
        <span className="text-sm text-(--ink-2)">No diálogo de impressão, escolha <b>Salvar como PDF</b>.</span>
      </div>

      {failed ? (
        <p>Não foi possível carregar os pitches. Tente de novo.</p>
      ) : (
        <>
          {!single && (
            <header>
              <div className="eyebrow">Uso interno · {today}</div>
              <h1 className="mb-1 text-3xl">Pitches {list} · {bu.name}</h1>
              <p className="mb-4 text-sm text-(--ink-2)">{pitches.length} {pitches.length === 1 ? "pitch" : "pitches"}. É o texto que o vendedor vê em cada segmento.</p>
              <table className="w-full border-collapse text-[12.5px]">
                <thead><tr className="border-b-2 border-(--forest) text-left text-[11px] uppercase tracking-wider text-(--ink-3)"><th className="py-1.5 pr-2">Oferta</th><th className="pr-2">Segmento</th><th className="pr-2">Situação</th><th className="pr-2 text-right">Oferta</th><th className="text-right">Pitch</th></tr></thead>
                <tbody>
                  {pitches.map((p) => (
                    <tr key={`${p.segmentId}:${p.offerId}`} className="break-inside-avoid border-b border-(--line) align-top">
                      <td className="py-1.5 pr-2">{p.offerName}</td><td className="pr-2">{p.segmentName}</td><td className="pr-2">{FOCUS_STATUS[focusStatus(p)].label}</td><td className="pr-2 text-right font-semibold tabular-nums">{p.offerScore ?? "–"}</td><td className="text-right tabular-nums">{p.score ? scoreTotal(p.score.levels) : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </header>
          )}

          {pitches.map((p) => {
            const pitch = effectivePitch(p.buVersion, p.segmentVersion).pitch;
            return (
              <article key={`${p.segmentId}:${p.offerId}`} className={single ? "" : "break-before-page pt-8 print:pt-0"}>
                <div className="eyebrow">{bu.name} · {p.segmentName} · {list}{p.offerScore != null ? ` · nota da oferta ${p.offerScore}` : ""}{single ? ` · ${today} · uso interno` : ""}</div>
                <h2 className="mb-2 text-3xl">{p.offerName}</h2>
                {(pitch?.descricao ?? "").trim() && <p className="mb-4 text-[15px] leading-relaxed text-(--ink-2)">{pitch!.descricao}</p>}
                <Score p={p} reasons={single} />
                <PitchBody pitch={pitch} />
              </article>
            );
          })}
        </>
      )}
    </div>
  );
}
