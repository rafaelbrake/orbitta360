"use client";

import { useState } from "react";
import { deleteCard, deleteConcept, moveCard, moveConcept, saveCard, saveConcept } from "@/app/actions/validation";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Icon } from "@/components/Icon";
import type { SaveResult } from "@/app/actions/bu";
import { OFFER_ROLES, OFFER_ROLE_LABEL, type OfferRole } from "@/lib/validation";
import type { CardRow, ConceptRow, SegmentOffer } from "@/lib/validation-data";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">{label}{hint && <span className="font-normal text-(--ink-3)"> · {hint}</span>}</span>{children}</label>;
}

function Footer({ dirty, busy, error, onSave, label = "Salvar", existing = true }: { dirty: boolean; busy: boolean; error: string | null; onSave: () => void; label?: string; existing?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn btn-primary btn-sm" onClick={onSave} disabled={busy || !dirty}>{busy ? "Salvando…" : label}</button>
      {error && <span role="alert" className="text-sm font-semibold text-(--danger)">{error}</span>}
      {existing && !error && !dirty && !busy && <span className="inline-flex items-center gap-1 text-sm text-(--brand-800)"><Icon name="check_circle" size={16} />Salvo</span>}
    </div>
  );
}

function CardEditor({ segmentId, card, onSaved, onCancel }: { segmentId: string; card: CardRow | null; onSaved: (c: CardRow) => void; onCancel?: () => void }) {
  const blank = { text: "", roles: "", sources: "", active: true };
  const initial = card ? { text: card.text, roles: card.roles, sources: card.sources, active: card.active } : blank;
  const [saved, setSaved] = useState(initial);
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);

  async function save() {
    setBusy(true); setError(null);
    const values = v;
    try {
      const r = await saveCard(segmentId, card?.id ?? null, values);
      if (!r.ok) { setError(r.error); return; }
      onSaved({ id: r.id ?? card!.id, sort: card?.sort ?? 9999, ...values });
      setSaved(values);
      if (!card) setV(blank);
    } catch {
      setError("Não foi possível salvar. Atualize a página e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 border-t border-(--line) pt-3">
      <Field label={card ? "Cartão" : "Novo cartão"} hint="o texto que o cliente lê, na primeira pessoa e sem jargão">
        <textarea className="input min-h-20 w-full" value={v.text} maxLength={400} onChange={(e) => setV({ ...v, text: e.target.value })} />
      </Field>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Cargos que mais sentem" hint="interno"><input className="input w-full" value={v.roles} maxLength={300} onChange={(e) => setV({ ...v, roles: e.target.value })} /></Field>
        <Field label="Pitches que alimentam o cartão" hint="interno"><input className="input w-full" value={v.sources} maxLength={600} onChange={(e) => setV({ ...v, sources: e.target.value })} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />Usar nas entrevistas</label>
      <div className="flex flex-wrap items-center gap-3">
        <Footer dirty={dirty} busy={busy} error={error} onSave={save} label={card ? "Salvar cartão" : "Adicionar cartão"} existing={!!card} />
        {onCancel && <button type="button" className="btn btn-sm btn-ghost" onClick={onCancel}>{card ? "Fechar" : "Cancelar"}</button>}
      </div>
    </div>
  );
}

interface OfferLine { offerId: string; role: OfferRole; label: string; blurb: string }

function ConceptEditor({ segmentId, concept, cards, offers, onSaved, onCancel }: { segmentId: string; concept: ConceptRow | null; cards: CardRow[]; offers: SegmentOffer[]; onSaved: (c: ConceptRow) => void; onCancel?: () => void }) {
  const blank = { title: "", cardId: "", forWhom: "", problem: "", howPoints: "", changes: "", names: "", active: true, offers: [] as OfferLine[] };
  const initial = concept ? { title: concept.title, cardId: concept.cardId ?? "", forWhom: concept.forWhom, problem: concept.problem, howPoints: concept.howPoints, changes: concept.changes, names: concept.names.join("\n"), active: concept.active,
    offers: concept.offers.filter((o) => o.active).map((o): OfferLine => ({ offerId: o.offerId, role: o.role, label: o.label, blurb: o.blurb })) } : blank;
  const [saved, setSaved] = useState(initial);
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const nameOf = new Map<string, string>([...offers.map((o): [string, string] => [o.id, `${o.buCode} · ${o.name}`]), ...(concept?.offers ?? []).map((o): [string, string] => [o.offerId, `${o.buCode} · ${o.name}`])]);
  const addable = offers.filter((o) => !v.offers.some((x) => x.offerId === o.id));
  const setLine = (i: number, patch: Partial<OfferLine>) => setV({ ...v, offers: v.offers.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  async function save() {
    setBusy(true); setError(null);
    const values = v;
    const names = values.names.split("\n").map((n) => n.trim()).filter(Boolean).slice(0, 4);
    try {
      const r = await saveConcept(segmentId, concept?.id ?? null, { title: values.title, cardId: values.cardId || null, forWhom: values.forWhom, problem: values.problem, howPoints: values.howPoints, changes: values.changes, names, active: values.active, offers: values.offers });
      if (!r.ok) { setError(r.error); return; }
      onSaved({ id: r.id ?? concept!.id, sort: concept?.sort ?? 9999, cardId: values.cardId || null, title: values.title.trim(), forWhom: values.forWhom, problem: values.problem, howPoints: values.howPoints, changes: values.changes, names, active: values.active,
        offers: values.offers.map((l, i): ConceptRow["offers"][number] => { const known = concept?.offers.find((o) => o.offerId === l.offerId); const seg = offers.find((o) => o.id === l.offerId); return { offerId: l.offerId, name: known?.name ?? seg?.name ?? "", buCode: known?.buCode ?? seg?.buCode ?? "—", role: l.role, label: l.label, blurb: l.blurb, description: known?.description ?? "", active: true, sort: i }; }) });
      setSaved(values);
      if (!concept) setV(blank);
    } catch {
      setError("Não foi possível salvar. Atualize a página e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 border-t border-(--line) pt-3">
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={concept ? "Combinação" : "Nova combinação"} hint="título curto, sem marca"><input className="input w-full" value={v.title} maxLength={200} onChange={(e) => setV({ ...v, title: e.target.value })} /></Field>
        <Field label="Aparece quando o cliente põe no topo o cartão" hint="opcional">
          <select className="input w-full" value={v.cardId} onChange={(e) => setV({ ...v, cardId: e.target.value })}>
            <option value="">Nenhum em especial</option>
            {cards.map((c) => <option key={c.id} value={c.id}>{c.text.length > 90 ? `${c.text.slice(0, 90)}…` : c.text}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Para quem"><input className="input w-full" value={v.forWhom} maxLength={400} onChange={(e) => setV({ ...v, forWhom: e.target.value })} /></Field>
      <Field label="O problema"><textarea className="input min-h-16 w-full" value={v.problem} maxLength={600} onChange={(e) => setV({ ...v, problem: e.target.value })} /></Field>
      <Field label="Como funcionaria" hint="um ponto por linha, até três"><textarea className="input min-h-24 w-full" value={v.howPoints} maxLength={1200} onChange={(e) => setV({ ...v, howPoints: e.target.value })} /></Field>
      <Field label="O que muda"><textarea className="input min-h-16 w-full" value={v.changes} maxLength={600} onChange={(e) => setV({ ...v, changes: e.target.value })} /></Field>
      <Field label="Nomes candidatos" hint="um por linha, até quatro; a ordem muda de uma entrevista para outra"><textarea className="input min-h-20 w-full" value={v.names} onChange={(e) => setV({ ...v, names: e.target.value })} /></Field>
      <section aria-label="Ofertas da combinação" className="space-y-2 rounded-xl border border-(--line) p-3">
        <h4 className="text-sm font-semibold text-(--forest)">Ofertas que compõem a combinação <span className="font-normal text-(--ink-3)">· o cliente reage a cada uma; a primeira “porta de entrada” abre a conversa</span></h4>
        {v.offers.length === 0 && <p className="text-sm text-(--ink-3)">Nenhuma oferta ainda.</p>}
        {v.offers.map((l, i) => (
          <div key={l.offerId} className="grid gap-2 rounded-lg bg-(--brand-50) p-2 md:grid-cols-[minmax(0,1.4fr)_11rem_minmax(0,1fr)_minmax(0,1.4fr)_auto]">
            <div className="self-center text-sm font-semibold">{nameOf.get(l.offerId) ?? l.offerId}</div>
            <select className="input w-full text-sm" value={l.role} onChange={(e) => setLine(i, { role: e.target.value as OfferRole })} aria-label="Papel da oferta">
              {OFFER_ROLES.map((r) => <option key={r} value={r}>{OFFER_ROLE_LABEL[r]}</option>)}
            </select>
            <input className="input w-full text-sm" value={l.label} maxLength={200} onChange={(e) => setLine(i, { label: e.target.value })} placeholder="Nome para o cliente (opcional)" aria-label="Nome para o cliente" />
            <input className="input w-full text-sm" value={l.blurb} maxLength={400} onChange={(e) => setLine(i, { blurb: e.target.value })} placeholder="Uma linha em palavras do cliente (opcional)" aria-label="Descrição para o cliente" />
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setV({ ...v, offers: v.offers.filter((_, j) => j !== i) })}><Icon name="close" size={14} />Tirar</button>
          </div>
        ))}
        {addable.length > 0 && (
          <select className="input w-full text-sm md:w-auto" value="" aria-label="Adicionar oferta" onChange={(e) => { if (e.target.value) setV({ ...v, offers: [...v.offers, { offerId: e.target.value, role: v.offers.length === 0 ? "entrada" : "complemento", label: "", blurb: "" }] }); }}>
            <option value="">Adicionar oferta…</option>
            {addable.map((o) => <option key={o.id} value={o.id}>{o.buCode} · {o.name} ({o.level === "foco" ? "Foco" : "Apoio"})</option>)}
          </select>
        )}
        <p className="text-xs text-(--ink-3)">Sem texto próprio, o cliente vê o nome e a descrição da oferta. Tirar uma oferta não apaga as respostas já dadas.</p>
      </section>
      <p className="text-sm text-(--ink-3)">Os cartões de conceito não levam número, marca nem preço.</p>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />Usar nas entrevistas</label>
      <div className="flex flex-wrap items-center gap-3">
        <Footer dirty={dirty} busy={busy} error={error} onSave={save} label={concept ? "Salvar combinação" : "Adicionar combinação"} existing={!!concept} />
        {onCancel && <button type="button" className="btn btn-sm btn-ghost" onClick={onCancel}>{concept ? "Fechar" : "Cancelar"}</button>}
      </div>
    </div>
  );
}

function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "warn" | "ok" }) {
  const cls = tone === "warn" ? "bg-amber-100 text-amber-900" : tone === "ok" ? "bg-(--brand-50) text-(--brand-800)" : "bg-(--line) text-(--ink-2)";
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}

/** Cabeçalho de um item: posição, título, situação e as ações (subir, descer, editar, desativar, excluir). */
function ItemHeader({ n, total, title, active, usedIn, extra, kind, open, busy, error, onToggleOpen, onMove, onToggleActive, onDelete, onDuplicate }: {
  n: number; total: number; title: string; active: boolean; usedIn: number; extra?: React.ReactNode; kind: "cartão" | "combinação"; open: boolean; busy: boolean; error: string | null;
  onToggleOpen: () => void; onMove: (dir: "up" | "down") => void; onToggleActive: () => void; onDelete: () => Promise<void>; onDuplicate?: () => void;
}) {
  const fem = kind === "combinação";
  const used = usedIn > 0;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex shrink-0 flex-col items-center">
          <button type="button" className="btn btn-sm btn-icon" aria-label={`Subir ${kind}`} disabled={busy || n === 1} onClick={() => onMove("up")}><Icon name="keyboard_arrow_down" size={18} className="rotate-180" /></button>
          <span className="text-xs tabular-nums text-(--ink-3)" aria-label={`Posição ${n} de ${total}`}>{n}</span>
          <button type="button" className="btn btn-sm btn-icon" aria-label={`Descer ${kind}`} disabled={busy || n === total} onClick={() => onMove("down")}><Icon name="keyboard_arrow_down" size={18} /></button>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className={`text-base font-semibold ${active ? "text-(--forest)" : "text-(--ink-3)"}`}>{title || "(sem título)"}</h3>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {!active && <Badge tone="warn">{fem ? "Desativada" : "Desativado"} · fora das próximas entrevistas</Badge>}
            {extra}
            {used ? <Badge tone="ok">{fem ? "Usada" : "Usado"} em {usedIn} entrevista{usedIn === 1 ? "" : "s"}</Badge> : <Badge>{fem ? "Ainda não usada" : "Ainda não usado"}</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-sm" aria-expanded={open} onClick={onToggleOpen}><Icon name="edit" size={14} />{open ? "Fechar" : "Editar"}</button>
          {onDuplicate && <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={onDuplicate}><Icon name="content_copy" size={14} />Duplicar</button>}
          <button type="button" className="btn btn-sm btn-ghost" disabled={busy} onClick={onToggleActive}>{active ? "Desativar" : "Reativar"}</button>
          {used ? (
            <span className="text-xs text-(--ink-3)">Não dá para excluir: já tem respostas. {active ? "Desative para tirar das próximas." : ""}</span>
          ) : (
            <form action={onDelete}>
              <ConfirmSubmit className="btn btn-sm btn-ghost" danger confirmLabel="Excluir" title={`Excluir ${fem ? "esta" : "este"} ${kind}?`} message={`“${title}” sai do material e não dá para desfazer. ${fem ? "Ela ainda não foi usada" : "Ele ainda não foi usado"} em nenhuma entrevista.`}><Icon name="delete" size={14} />Excluir</ConfirmSubmit>
            </form>
          )}
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-(--danger)">{error}</p>}
    </div>
  );
}

const move = <T,>(list: T[], from: number, to: number) => { const next = [...list]; [next[from], next[to]] = [next[to], next[from]]; return next; };

interface Usage { cards: Record<string, number>; concepts: Record<string, number> }

/**
 * Material das entrevistas: os cartões de dor e as combinações a testar. Cria, altera, reordena, duplica e exclui.
 * Só se exclui o que nenhuma entrevista usou; depois disso resta desativar (some das próximas entrevistas, os resultados ficam).
 */
export function ValidationMaterial({ segmentId, cards: c0, concepts: k0, offers, usage }: { segmentId: string; cards: CardRow[]; concepts: ConceptRow[]; offers: SegmentOffer[]; usage: Usage }) {
  const [cards, setCards] = useState(c0);
  const [concepts, setConcepts] = useState(k0);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<"card" | "concept" | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ id: string; text: string } | null>(null);
  const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);
  const errorOf = (id: string) => (problem?.id === id ? problem.text : null);

  /** Roda uma ação do servidor; se falhar, mostra o motivo no item e não mexe na lista. */
  async function run<T extends SaveResult>(id: string, act: () => Promise<T>, done: (r: T & { ok: true }) => void) {
    setBusy(true); setProblem(null);
    try {
      const r = await act();
      if (!r.ok) { setProblem({ id, text: r.error }); return; }
      done(r as T & { ok: true });
    } catch {
      setProblem({ id, text: "Não foi possível concluir. Atualize a página e tente de novo." });
    } finally {
      setBusy(false);
    }
  }

  const conceptValues = (c: ConceptRow, active: boolean, title = c.title) => ({ title, cardId: c.cardId, forWhom: c.forWhom, problem: c.problem, howPoints: c.howPoints, changes: c.changes, names: c.names, active,
    offers: c.offers.filter((o) => o.active).map((o) => ({ offerId: o.offerId, role: o.role, label: o.label, blurb: o.blurb })) });

  function moveCardAt(i: number, dir: "up" | "down") {
    const to = dir === "up" ? i - 1 : i + 1;
    run(cards[i].id, () => moveCard(segmentId, cards[i].id, dir), () => setCards((l) => move(l, i, to)));
  }
  function moveConceptAt(i: number, dir: "up" | "down") {
    const to = dir === "up" ? i - 1 : i + 1;
    run(concepts[i].id, () => moveConcept(segmentId, concepts[i].id, dir), () => setConcepts((l) => move(l, i, to)));
  }
  /** A cópia nasce desativada, para não entrar nas entrevistas antes de ser revista, e já abre para edição. */
  function duplicate(c: ConceptRow) {
    const title = `${c.title} (cópia)`.slice(0, 200);
    run(c.id, () => saveConcept(segmentId, null, conceptValues(c, false, title)), (r) => {
      if (!r.id) return;
      setConcepts((l) => [...l, { ...c, id: r.id!, title, active: false, sort: 9999 }]);
      setOpen(r.id);
    });
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="h-concepts">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="h-concepts" className="mb-1">Combinações para testar</h2>
            <p className="text-sm text-(--ink-2)">Ideias em construção que o cliente vê depois de ordenar os cartões. Os nomes são candidatos: o objetivo é ver qual ele entende e usa. A ordem da lista é a ordem em que aparecem (as ligadas ao cartão do topo sobem).</p>
          </div>
          {adding !== "concept" && <button type="button" className="btn btn-primary" onClick={() => { setAdding("concept"); setOpen(null); }}><Icon name="add" size={18} />Nova combinação</button>}
        </div>
        {adding === "concept" && (
          <div className="card mb-3">
            <ConceptEditor key={`novo-${concepts.length}`} segmentId={segmentId} concept={null} cards={cards} offers={offers} onSaved={(n) => { setConcepts((l) => upsert(l, n)); setAdding(null); }} onCancel={() => setAdding(null)} />
          </div>
        )}
        {concepts.length === 0 && adding !== "concept" && <p className="rounded-xl border border-dashed border-(--line-strong) p-6 text-(--ink-3)">Nenhuma combinação ainda. Crie a primeira em “Nova combinação”.</p>}
        <div className="space-y-3">
          {concepts.map((c, i) => (
            <article key={`${c.id}-${c.active}`} className={`card space-y-3 ${c.active ? "" : "opacity-80"}`}>
              <ItemHeader
                n={i + 1} total={concepts.length} title={c.title} active={c.active} usedIn={usage.concepts[c.id] ?? 0} kind="combinação" open={open === c.id} busy={busy} error={errorOf(c.id)}
                extra={<Badge>{c.offers.filter((o) => o.active).length} oferta{c.offers.filter((o) => o.active).length === 1 ? "" : "s"}</Badge>}
                onToggleOpen={() => setOpen(open === c.id ? null : c.id)} onMove={(d) => moveConceptAt(i, d)}
                onToggleActive={() => run(c.id, () => saveConcept(segmentId, c.id, conceptValues(c, !c.active)), () => setConcepts((l) => l.map((x) => (x.id === c.id ? { ...x, active: !c.active } : x))))}
                onDelete={async () => { await run(c.id, () => deleteConcept(segmentId, c.id), () => { setConcepts((l) => l.filter((x) => x.id !== c.id)); setOpen(null); }); }}
                onDuplicate={() => duplicate(c)}
              />
              {open === c.id && <ConceptEditor segmentId={segmentId} concept={c} cards={cards} offers={offers} onSaved={(n) => setConcepts((l) => upsert(l, n))} onCancel={() => setOpen(null)} />}
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="h-cards">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="h-cards" className="mb-1">Cartões de dor</h2>
            <p className="text-sm text-(--ink-2)">O cliente lê só o texto do cartão. Cargos e pitches são anotações internas.</p>
          </div>
          {adding !== "card" && <button type="button" className="btn btn-primary" onClick={() => { setAdding("card"); setOpen(null); }}><Icon name="add" size={18} />Novo cartão</button>}
        </div>
        {adding === "card" && (
          <div className="card mb-3">
            <CardEditor key={`novo-${cards.length}`} segmentId={segmentId} card={null} onSaved={(n) => { setCards((l) => upsert(l, n)); setAdding(null); }} onCancel={() => setAdding(null)} />
          </div>
        )}
        {cards.length === 0 && adding !== "card" && <p className="rounded-xl border border-dashed border-(--line-strong) p-6 text-(--ink-3)">Nenhum cartão ainda. Crie o primeiro em “Novo cartão”.</p>}
        <div className="space-y-3">
          {cards.map((c, i) => (
            <article key={`${c.id}-${c.active}`} className={`card space-y-3 ${c.active ? "" : "opacity-80"}`}>
              <ItemHeader
                n={i + 1} total={cards.length} title={c.text.length > 120 ? `${c.text.slice(0, 120)}…` : c.text} active={c.active} usedIn={usage.cards[c.id] ?? 0} kind="cartão" open={open === c.id} busy={busy} error={errorOf(c.id)}
                onToggleOpen={() => setOpen(open === c.id ? null : c.id)} onMove={(d) => moveCardAt(i, d)}
                onToggleActive={() => run(c.id, () => saveCard(segmentId, c.id, { text: c.text, roles: c.roles, sources: c.sources, active: !c.active }), () => setCards((l) => l.map((x) => (x.id === c.id ? { ...x, active: !c.active } : x))))}
                onDelete={async () => { await run(c.id, () => deleteCard(segmentId, c.id), () => { setCards((l) => l.filter((x) => x.id !== c.id)); setOpen(null); }); }}
              />
              {open === c.id && <CardEditor segmentId={segmentId} card={c} onSaved={(n) => setCards((l) => upsert(l, n))} onCancel={() => setOpen(null)} />}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
