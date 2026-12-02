"use client";

import { useState } from "react";
import { saveCard, saveConcept } from "@/app/actions/validation";
import { Icon } from "@/components/Icon";
import { OFFER_ROLES, OFFER_ROLE_LABEL, type OfferRole } from "@/lib/validation";
import type { CardRow, ConceptRow, SegmentOffer } from "@/lib/validation-data";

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

interface OfferLine { offerId: string; role: OfferRole; label: string; blurb: string }

function ConceptEditor({ segmentId, concept, cards, offers, onSaved }: { segmentId: string; concept: ConceptRow | null; cards: CardRow[]; offers: SegmentOffer[]; onSaved: (c: ConceptRow) => void }) {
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
      <Footer dirty={dirty} busy={busy} error={error} onSave={save} label={concept ? "Salvar combinação" : "Adicionar combinação"} />
    </div>
  );
}

/** Material das entrevistas: os cartões de dor e as combinações a testar. Cartões e combinações não se apagam; desmarque "Usar nas entrevistas". */
export function ValidationMaterial({ segmentId, cards: c0, concepts: k0, offers }: { segmentId: string; cards: CardRow[]; concepts: ConceptRow[]; offers: SegmentOffer[] }) {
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
          {concepts.map((c) => <ConceptEditor key={c.id} segmentId={segmentId} concept={c} cards={cards} offers={offers} onSaved={(n) => setConcepts((l) => upsert(l, n))} />)}
          <ConceptEditor key={`novo-${concepts.length}`} segmentId={segmentId} concept={null} cards={cards} offers={offers} onSaved={(n) => setConcepts((l) => upsert(l, n))} />
        </div>
      </section>
    </div>
  );
}
