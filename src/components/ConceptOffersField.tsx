"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { OFFER_ROLES, OFFER_ROLE_LABEL, type OfferRole } from "@/lib/validation";
import type { SegmentOffer } from "@/lib/validation-data";

export interface OfferLine { offerId: string; role: OfferRole; label: string; blurb: string }

/**
 * Ofertas que compõem a combinação. Cada linha vira campos do formulário (offer_id, offer_role, offer_label, offer_blurb),
 * na ordem da tela; quem lê o formulário no servidor casa os quatro pelo índice.
 */
export function ConceptOffersField({ offers, initial, knownNames }: { offers: SegmentOffer[]; initial: OfferLine[]; knownNames: Record<string, string> }) {
  const [lines, setLines] = useState(initial);
  const nameOf = new Map<string, string>([...offers.map((o): [string, string] => [o.id, `${o.buCode} · ${o.name}`]), ...Object.entries(knownNames)]);
  const addable = offers.filter((o) => !lines.some((x) => x.offerId === o.id));
  const set = (i: number, patch: Partial<OfferLine>) => setLines((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <section aria-label="Ofertas da combinação" className="space-y-2 rounded-xl border border-(--line) p-3">
      <h3 className="text-sm font-semibold text-(--forest)">Ofertas que compõem a combinação <span className="font-normal text-(--ink-3)">· o cliente reage a cada uma; a primeira “porta de entrada” abre a conversa</span></h3>
      {lines.length === 0 && <p className="text-sm text-(--ink-3)">Nenhuma oferta ainda.</p>}
      {lines.map((l, i) => (
        <div key={l.offerId} className="grid gap-2 rounded-lg bg-(--brand-50) p-2 md:grid-cols-[minmax(0,1.4fr)_11rem_minmax(0,1fr)_minmax(0,1.4fr)_auto]">
          <input type="hidden" name="offer_id" value={l.offerId} />
          <div className="self-center text-sm font-semibold">{nameOf.get(l.offerId) ?? l.offerId}</div>
          <select name="offer_role" className="input w-full text-sm" value={l.role} onChange={(e) => set(i, { role: e.target.value as OfferRole })} aria-label="Papel da oferta">
            {OFFER_ROLES.map((r) => <option key={r} value={r}>{OFFER_ROLE_LABEL[r]}</option>)}
          </select>
          <input name="offer_label" className="input w-full text-sm" value={l.label} maxLength={200} onChange={(e) => set(i, { label: e.target.value })} placeholder="Nome para o cliente (opcional)" aria-label="Nome para o cliente" />
          <input name="offer_blurb" className="input w-full text-sm" value={l.blurb} maxLength={400} onChange={(e) => set(i, { blurb: e.target.value })} placeholder="Uma linha em palavras do cliente (opcional)" aria-label="Descrição para o cliente" />
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setLines((x) => x.filter((_, j) => j !== i))}><Icon name="close" size={14} />Tirar</button>
        </div>
      ))}
      {addable.length > 0 && (
        <select className="input w-full text-sm md:w-auto" value="" aria-label="Adicionar oferta" onChange={(e) => { const id = e.target.value; if (id) setLines((x) => [...x, { offerId: id, role: x.length === 0 ? "entrada" : "complemento", label: "", blurb: "" }]); }}>
          <option value="">Adicionar oferta…</option>
          {addable.map((o) => <option key={o.id} value={o.id}>{o.buCode} · {o.name} ({o.level === "foco" ? "Foco" : "Apoio"})</option>)}
        </select>
      )}
      <p className="text-xs text-(--ink-3)">Sem texto próprio, o cliente vê o nome e a descrição da oferta. Tirar uma oferta não apaga as respostas já dadas.</p>
    </section>
  );
}
