"use client";

import { useState } from "react";
import { saveReview } from "@/app/actions/validation";
import { Icon } from "@/components/Icon";
import type { ReviewRow } from "@/lib/validation-data";
import { PAIN_BAND_LABEL, REVIEW_LABEL, REVIEW_STATUS, type PainBand, type ReviewStatus } from "@/lib/validation";

type Filter = "C" | "resto" | "todas";
const BAND_STYLE: Record<PainBand, string> = {
  A: "bg-(--brand) text-white", B: "bg-(--brand-100) text-(--brand-800)", C: "bg-(--accent-100) text-(--accent-800)", sem: "bg-(--line) text-(--ink-2)",
};

interface Draft { status: ReviewStatus; finalText: string; note: string }

function ReviewCard({ segmentId, row, readOnly, onSaved }: { segmentId: string; row: ReviewRow; readOnly: boolean; onSaved: (offerId: string, d: Draft) => void }) {
  const initial: Draft = { status: row.status, finalText: row.finalText, note: row.note };
  const [saved, setSaved] = useState(initial);
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = v.status !== saved.status || v.finalText !== saved.finalText || v.note !== saved.note;

  async function save() {
    if (v.status === "ajustada" && !v.finalText.trim()) { setError("Escreva a dor ajustada, ou marque “Dor confirmada”."); return; }
    setBusy(true); setError(null);
    const values = v;
    try {
      const r = await saveReview(segmentId, row.offerId, values);
      if (!r.ok) setError(r.error);
      else { setSaved(values); onSaved(row.offerId, values); }
    } catch {
      setError("Não foi possível salvar. Atualize a página e tente de novo; copie o texto antes.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="card" aria-label={row.name}>
      <header className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-semibold text-(--forest)">{row.name}</h3>
        <span className="badge bg-(--brand-50) ring-1 ring-(--line)">{row.buCode}{row.code ? ` · ${row.code}` : ""}</span>
        <span className={`badge ${row.level === "foco" ? "bg-(--forest) text-white" : "bg-(--brand-100) text-(--brand-800)"}`}>{row.level === "foco" ? "Foco" : "Apoio"}</span>
        <span className={`badge ${BAND_STYLE[row.band]}`}>{PAIN_BAND_LABEL[row.band]}</span>
        <span className={`badge ml-auto ${saved.status === "pendente" ? "bg-amber-100 text-amber-900" : "bg-(--brand-50) text-(--brand-800) ring-1 ring-(--calm)"}`}>
          <Icon name={saved.status === "pendente" ? "edit" : "check_circle"} size={14} />{REVIEW_LABEL[saved.status]}{dirty ? " · não salvo" : ""}
        </span>
      </header>

      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <section>
            <h4 className="eyebrow mb-1">Hoje no pitch</h4>
            <p className="whitespace-pre-wrap rounded-lg bg-(--brand-50) px-3 py-2 text-sm">{row.current || <span className="text-(--ink-3)">Sem texto de dores.</span>}</p>
          </section>
          {row.reason && (
            <section>
              <h4 className="eyebrow mb-1">Por que a dor foi avaliada assim</h4>
              <p className="text-sm text-(--ink-2)">{row.reason}</p>
            </section>
          )}
          {row.draft && (
            <section>
              <h4 className="eyebrow mb-1">Hipótese de dor (rascunho)</h4>
              <p className="whitespace-pre-wrap rounded-lg border border-dashed border-(--line-strong) px-3 py-2 text-sm">{row.draft}</p>
              {!readOnly && (
                <button type="button" className="btn btn-sm mt-2" onClick={() => setV({ ...v, finalText: row.draft, status: v.status === "pendente" ? "ajustada" : v.status })}>
                  <Icon name="content_copy" size={14} />Usar a hipótese como ponto de partida
                </button>
              )}
            </section>
          )}
        </div>

        <div className="space-y-3">
          <fieldset disabled={readOnly || busy} className="space-y-3">
            <legend className="eyebrow mb-1">Sua revisão</legend>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Situação da dor">
              {REVIEW_STATUS.filter((s) => s !== "pendente").map((s) => (
                <button key={s} type="button" role="radio" aria-checked={v.status === s} onClick={() => setV({ ...v, status: s })}
                  className={`btn btn-sm ${v.status === s ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>{REVIEW_LABEL[s]}</button>
              ))}
              {v.status !== "pendente" && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setV({ ...v, status: "pendente" })}><Icon name="undo" size={14} />Voltar para “a revisar”</button>}
            </div>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-(--forest)">A dor, como o segmento a vê</span>
              <textarea className="input min-h-28 w-full" value={v.finalText} maxLength={4000} onChange={(e) => setV({ ...v, finalText: e.target.value })}
                placeholder="Quem sente, o que acontece e qual a consequência. Se a dor do pitch já está certa, deixe em branco e marque “Dor confirmada”." />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-semibold text-(--forest)">O que perguntar ao cliente sobre isso <span className="font-normal text-(--ink-3)">(opcional)</span></span>
              <textarea className="input min-h-16 w-full" value={v.note} maxLength={1000} onChange={(e) => setV({ ...v, note: e.target.value })} />
            </label>
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            {!readOnly && <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !dirty}>{busy ? "Salvando…" : "Salvar revisão"}</button>}
            {error && <span role="alert" className="text-sm font-semibold text-(--danger)">{error}</span>}
            {!error && !dirty && saved.status !== "pendente" && <span className="inline-flex items-center gap-1 text-sm text-(--brand-800)"><Icon name="check_circle" size={16} />Salvo</span>}
          </div>
        </div>
      </div>
    </article>
  );
}

/** Etapa 1: o líder revisa, antes das entrevistas, as dores dos pitches mais fracos. Não altera o pitch. */
export function ValidationReview({ segmentId, rows: initial, readOnly = false }: { segmentId: string; rows: ReviewRow[]; readOnly?: boolean }) {
  const [rows, setRows] = useState(initial);
  const [filter, setFilter] = useState<Filter>(initial.some((r) => r.band === "C") ? "C" : "todas");
  const count = (f: Filter) => rows.filter((r) => (f === "C" ? r.band === "C" : f === "resto" ? r.band !== "C" : true)).length;
  const shown = rows.filter((r) => (filter === "C" ? r.band === "C" : filter === "resto" ? r.band !== "C" : true));
  const c = rows.filter((r) => r.band === "C");
  const reviewed = c.filter((r) => r.status !== "pendente").length;

  function onSaved(offerId: string, d: Draft) {
    setRows((rs) => rs.map((r) => (r.offerId === offerId ? { ...r, status: d.status, finalText: d.finalText, note: d.note } : r)));
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar ofertas">
        {([["C", "Faixa C (revisar antes)"], ["resto", "Outras faixas"], ["todas", "Todas"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}
            className={`btn ${filter === k ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>{label} <span className="tabular-nums opacity-80">({count(k)})</span></button>
        ))}
        <span className="ml-auto text-sm text-(--ink-2)">Faixa C revisada: <b className="tabular-nums">{reviewed}</b> de <b className="tabular-nums">{c.length}</b></span>
      </div>
      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-(--line-strong) p-6 text-(--ink-3)">Nenhuma oferta nesta faixa. As ofertas aparecem aqui quando estão em Foco ou Apoio no segmento e têm a nota do pitch carregada.</p>
      ) : (
        <div className="space-y-4">{shown.map((r) => <ReviewCard key={r.offerId} segmentId={segmentId} row={r} readOnly={readOnly} onSaved={onSaved} />)}</div>
      )}
    </div>
  );
}
