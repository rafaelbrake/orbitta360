"use client";

import { useState } from "react";
import { saveCard, saveConcept } from "@/app/actions/validation";
import { Icon } from "@/components/Icon";
import type { CardRow, ConceptRow } from "@/lib/validation-data";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">{label}{hint && <span className="font-normal text-(--ink-3)"> · {hint}</span>}</span>{children}</label>;
}

function Footer({ dirty, busy, error, onSave, label = "Salvar" }: { dirty: boolean; busy: boolean; error: string | null; onSave: () => void; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn btn-primary btn-sm" onClick={onSave} disabled={busy || !dirty}>{busy ? "Salvando…" : label}</button>
      {error && <span role="alert" className="text-sm font-semibold text-(--danger)">{error}</span>}
      {!error && !dirty && !busy && <span className="inline-flex items-center gap-1 text-sm text-(--brand-800)"><Icon name="check_circle" size={16} />Salvo</span>}
    </div>
  );
}

function CardEditor({ segmentId, card, onSaved }: { segmentId: string; card: CardRow | null; onSaved: (c: CardRow) => void }) {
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
    <div className={`card space-y-3 ${card && !card.active ? "opacity-70" : ""}`}>
      <Field label={card ? "Cartão" : "Novo cartão"} hint="o texto que o cliente lê, na primeira pessoa e sem jargão">
        <textarea className="input min-h-20 w-full" value={v.text} maxLength={400} onChange={(e) => setV({ ...v, text: e.target.value })} />
      </Field>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Cargos que mais sentem" hint="interno"><input className="input w-full" value={v.roles} maxLength={300} onChange={(e) => setV({ ...v, roles: e.target.value })} /></Field>
        <Field label="Pitches que alimentam o cartão" hint="interno"><input className="input w-full" value={v.sources} maxLength={600} onChange={(e) => setV({ ...v, sources: e.target.value })} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />Usar nas entrevistas</label>
      <Footer dirty={dirty} busy={busy} error={error} onSave={save} label={card ? "Salvar cartão" : "Adicionar cartão"} />
    </div>
  );
}

function ConceptEditor({ segmentId, concept, cards, onSaved }: { segmentId: string; concept: ConceptRow | null; cards: CardRow[]; onSaved: (c: ConceptRow) => void }) {
  const blank = { title: "", cardId: "", forWhom: "", problem: "", howPoints: "", changes: "", names: "", active: true };
  const initial = concept ? { title: concept.title, cardId: concept.cardId ?? "", forWhom: concept.forWhom, problem: concept.problem, howPoints: concept.howPoints, changes: concept.changes, names: concept.names.join("\n"), active: concept.active } : blank;
  const [saved, setSaved] = useState(initial);
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);

  async function save() {
    setBusy(true); setError(null);
    const values = v;
    const names = values.names.split("\n").map((n) => n.trim()).filter(Boolean).slice(0, 4);
    try {
      const r = await saveConcept(segmentId, concept?.id ?? null, { title: values.title, cardId: values.cardId || null, forWhom: values.forWhom, problem: values.problem, howPoints: values.howPoints, changes: values.changes, names, active: values.active });
      if (!r.ok) { setError(r.error); return; }
      onSaved({ id: r.id ?? concept!.id, sort: concept?.sort ?? 9999, cardId: values.cardId || null, title: values.title.trim(), forWhom: values.forWhom, problem: values.problem, howPoints: values.howPoints, changes: values.changes, names, active: values.active });
      setSaved(values);
      if (!concept) setV(blank);
    } catch {
      setError("Não foi possível salvar. Atualize a página e tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`card space-y-3 ${concept && !concept.active ? "opacity-70" : ""}`}>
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
      <p className="text-sm text-(--ink-3)">Os cartões de conceito não levam número, marca nem preço.</p>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} />Usar nas entrevistas</label>
      <Footer dirty={dirty} busy={busy} error={error} onSave={save} label={concept ? "Salvar combinação" : "Adicionar combinação"} />
    </div>
  );
}

/** Material das entrevistas: os cartões de dor e as combinações a testar. Cartões e combinações não se apagam; desmarque "Usar nas entrevistas". */
export function ValidationMaterial({ segmentId, cards: c0, concepts: k0 }: { segmentId: string; cards: CardRow[]; concepts: ConceptRow[] }) {
  const [cards, setCards] = useState(c0);
  const [concepts, setConcepts] = useState(k0);
  const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-1">Cartões de dor</h2>
        <p className="mb-3 text-sm text-(--ink-2)">O cliente lê só o texto do cartão. Cargos e pitches são anotações internas.</p>
        <div className="space-y-3">
          {cards.map((c, i) => <CardEditor key={`${c.id}-${i}`} segmentId={segmentId} card={c} onSaved={(n) => setCards((l) => upsert(l, n))} />)}
          <CardEditor key={`novo-${cards.length}`} segmentId={segmentId} card={null} onSaved={(n) => setCards((l) => upsert(l, n))} />
        </div>
      </section>
      <section>
        <h2 className="mb-1">Combinações para testar</h2>
        <p className="mb-3 text-sm text-(--ink-2)">Ideias em construção que o cliente vê depois de ordenar os cartões. Os nomes são candidatos: o objetivo é ver qual ele entende e usa.</p>
        <div className="space-y-3">
          {concepts.map((c) => <ConceptEditor key={c.id} segmentId={segmentId} concept={c} cards={cards} onSaved={(n) => setConcepts((l) => upsert(l, n))} />)}
          <ConceptEditor key={`novo-${concepts.length}`} segmentId={segmentId} concept={null} cards={cards} onSaved={(n) => setConcepts((l) => upsert(l, n))} />
        </div>
      </section>
    </div>
  );
}
