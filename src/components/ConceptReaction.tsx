"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { MultiChoice } from "@/components/MultiChoice";
import type { OfferReactionInput, ReactionInput } from "@/app/actions/validation";
import { BUDGET_SOURCES, BUDGET_SOURCE_LABEL, BUY_MODES, BUY_MODE_LABEL, MAKES_SENSE, PRICING_MODELS, PRICING_MODEL_LABEL, MAKES_SENSE_LABEL, OFFER_ROLE_LABEL, SAME_DECIDER, SAME_DECIDER_LABEL, VERDICTS, clip, offerDetailOpen, seededOrder, splitLines, type BudgetSource, type BuyMode, type MakesSense, type PricingModel, type SameDecider, type Verdict } from "@/lib/validation";
import type { ConceptRow } from "@/lib/validation-data";

export const NO_NAME = "Nenhum destes";
export const emptyReaction = (): ReactionInput => ({ makesSense: null, buyMode: null, sameDecider: null, buyer: "", barrier: "", missing: "", preferredName: "", ownName: "", pricingModels: [], budgetSources: [], dependsOn: "", accelerator: "", offers: {} });
const emptyOffer = (): OfferReactionInput => ({ verdict: null, decider: "", note: "" });
export const isFilled = (r: ReactionInput | undefined): boolean => !!r && (r.makesSense !== null || r.buyMode !== null || r.sameDecider !== null || r.pricingModels.length > 0 || r.budgetSources.length > 0 || [r.buyer, r.barrier, r.missing, r.preferredName, r.ownName, r.dependsOn, r.accelerator].some((t) => t.trim())
  || Object.values(r.offers).some((o) => o.verdict !== null || o.decider.trim() || o.note.trim()));
const VERDICT_SHORT: Record<Verdict, string> = { faz_sentido: "Faz sentido", tirar: "Tiraria", nao_sei: "Não sei" };

function Choice<T extends string>({ label, options, value, onPick, big = false }: { label: string; options: readonly { key: T; label: string }[]; value: T | null; onPick: (k: T | null) => void; big?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => onPick(value === o.key ? null : o.key)}
          className={`btn ${big ? "!min-h-12 !px-5 !text-lg !font-semibold" : ""} ${value === o.key ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
          {value === o.key && <Icon name="check_circle" size={big ? 20 : 16} />}{o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Etapa 3: uma combinação (ideia em construção) e a reação do cliente.
 * No modo cliente ficam só a ideia, a pergunta "faz sentido?" e a escolha do nome; as anotações do condutor somem.
 */
export function ConceptReaction({ concept, seed, value, clientView, onChange }: { concept: ConceptRow; seed: string; value: ReactionInput; clientView: boolean; onChange: (r: ReactionInput) => void }) {
  const names = seededOrder(concept.names, seed);
  const points = splitLines(concept.howPoints);
  const offers = concept.offers.filter((o) => o.active || value.offers[o.offerId]);
  const [force, setForce] = useState(false);
  const hasOfferWork = Object.values(value.offers).some((o) => o.verdict !== null || o.decider.trim() || o.note.trim());
  const detail = force || offerDetailOpen(value.makesSense, hasOfferWork);
  // modelo comercial: abre junto com o detalhe por oferta (faz sentido ou em parte) e nunca some se já houver anotação
  const commercial = detail || value.pricingModels.length > 0 || value.budgetSources.length > 0 || !!value.dependsOn.trim() || !!value.accelerator.trim();
  const set = (patch: Partial<ReactionInput>) => onChange({ ...value, ...patch });
  const letter = (i: number) => String.fromCharCode(65 + i);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <article className="rounded-2xl border-2 border-(--brand) bg-white p-6 shadow-sm">
        <p className="eyebrow">Uma ideia em construção</p>
        <h3 className="mt-1 !text-3xl !leading-tight text-(--forest)">{concept.title}</h3>
        {concept.forWhom && <section className="mt-4"><h4 className="eyebrow mb-1">Para quem</h4><p className="text-xl leading-snug">{concept.forWhom}</p></section>}
        {concept.problem && <section className="mt-4"><h4 className="eyebrow mb-1">O problema</h4><p className="text-xl leading-snug">{concept.problem}</p></section>}
        {points.length > 0 && (
          <section className="mt-4"><h4 className="eyebrow mb-1">Como funcionaria</h4>
            <ol className="m-0 grid gap-2 pl-0">{points.map((p, i) => <li key={i} className="flex gap-3 text-xl leading-snug"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-(--brand-100) text-base font-bold text-(--brand-800)">{i + 1}</span><span>{p}</span></li>)}</ol>
          </section>
        )}
        {concept.changes && <section className="mt-4"><h4 className="eyebrow mb-1">O que muda</h4><p className="text-xl leading-snug">{concept.changes}</p></section>}
      </article>

      {offers.length > 0 && !detail && (
        <section aria-label="Ofertas da combinação" className="lg:col-span-1">
          <h4 className="mb-1 text-lg font-semibold text-(--forest)">O que compõe esta combinação</h4>
          <ul className="m-0 mb-3 flex flex-wrap gap-2 pl-0">
            {offers.map((o) => <li key={o.offerId} className="list-none rounded-full border border-(--line) bg-white px-3 py-1 text-base text-(--ink)">{o.label.trim() || o.name}</li>)}
          </ul>
          <p className="text-sm text-(--ink-2)">O detalhe de cada parte abre quando a resposta for “{MAKES_SENSE_LABEL.sim}” ou “{MAKES_SENSE_LABEL.em_parte}”.</p>
          {!clientView && <button type="button" className="btn btn-sm mt-2" onClick={() => setForce(true)}>Detalhar mesmo assim</button>}
        </section>
      )}

      {offers.length > 0 && detail && (
        <section aria-label="Ofertas da combinação" className="lg:col-span-1">
          <h4 className="mb-1 text-lg font-semibold text-(--forest)">O que compõe esta combinação</h4>
          <p className="mb-3 text-sm text-(--ink-2)">Para cada parte: faz sentido estar neste pacote, ou vocês a tirariam?{!clientView && " Anote quem decidiria a compra de cada uma."}</p>
          <div className="grid gap-3 md:grid-cols-2">
            {offers.map((o) => {
              const r = value.offers[o.offerId] ?? emptyOffer();
              const text = o.blurb.trim() || clip(o.description, 220);
              const setOffer = (patch: Partial<OfferReactionInput>) => onChange({ ...value, offers: { ...value.offers, [o.offerId]: { ...r, ...patch } } });
              return (
                <div key={o.offerId} className={`rounded-xl border bg-white p-3 ${r.verdict === "tirar" ? "border-red-300" : "border-(--line)"}`}>
                  <div className="flex items-start gap-2">
                    <h5 className="flex-1 text-lg font-semibold leading-snug text-(--forest)">{o.label.trim() || o.name}</h5>
                    {!clientView && <span className={`badge ${o.role === "entrada" ? "bg-(--forest) text-white" : "bg-(--brand-100) text-(--brand-800)"}`}>{OFFER_ROLE_LABEL[o.role]}</span>}
                  </div>
                  {text && <p className="mt-1 text-base leading-snug text-(--ink-2)">{text}</p>}
                  <div role="radiogroup" aria-label={`${o.label.trim() || o.name}: faz sentido no pacote?`} className="mt-2 flex flex-wrap gap-1.5">
                    {VERDICTS.map((k) => (
                      <button key={k} type="button" role="radio" aria-checked={r.verdict === k} onClick={() => setOffer({ verdict: r.verdict === k ? null : k })}
                        className={`btn !min-h-10 !text-base !font-semibold ${r.verdict === k ? (k === "tirar" ? "!border-red-700 !bg-red-700 !text-white" : "!border-(--brand) !bg-(--brand) !text-white") : ""}`}>{VERDICT_SHORT[k]}</button>
                    ))}
                  </div>
                  {!clientView && (
                    <div className="mt-2 grid gap-2">
                      <input className="input w-full text-sm" value={r.decider} maxLength={300} onChange={(e) => setOffer({ decider: e.target.value })} placeholder="Quem decide a compra disto (cargo ou área)" aria-label={`${o.name}: quem decide a compra`} />
                      <input className="input w-full text-sm" value={r.note} maxLength={600} onChange={(e) => setOffer({ note: e.target.value })} placeholder="Comentário do cliente" aria-label={`${o.name}: comentário`} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="space-y-5 lg:row-span-2 lg:col-start-2 lg:row-start-1">
        <section className="rounded-2xl border border-(--line) bg-white p-4">
          <h4 className="mb-2 text-lg font-semibold text-(--forest)">Isso faz sentido para vocês?</h4>
          <Choice<MakesSense> big label="Faz sentido?" options={MAKES_SENSE.map((k) => ({ key: k, label: MAKES_SENSE_LABEL[k] }))} value={value.makesSense} onPick={(k) => set({ makesSense: k })} />
        </section>

        {names.length > 0 && (
          <section className="rounded-2xl border border-(--line) bg-white p-4">
            <h4 className="mb-2 text-lg font-semibold text-(--forest)">Qual nome descreve melhor?</h4>
            <div role="radiogroup" aria-label="Nome que descreve melhor" className="grid gap-2">
              {[...names, NO_NAME].map((n, i) => {
                const none = n === NO_NAME;
                return (
                  <button key={n} type="button" role="radio" aria-checked={value.preferredName === n} onClick={() => set({ preferredName: value.preferredName === n ? "" : n })}
                    className={`btn !h-auto !min-h-12 !justify-start !gap-3 !px-4 !py-2 !text-left !text-lg !font-semibold ${value.preferredName === n ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${value.preferredName === n ? "bg-white text-(--brand)" : "bg-(--brand-100) text-(--brand-800)"}`}>{none ? "—" : letter(i)}</span>{n}
                  </button>
                );
              })}
            </div>
            <label className="mt-3 block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Como você chamaria isso na sua empresa?</span>
              <input className="input w-full !text-lg" value={value.ownName} maxLength={200} onChange={(e) => set({ ownName: e.target.value })} /></label>
          </section>
        )}

        {!clientView && (
          <section className="space-y-3 rounded-2xl border border-dashed border-(--line-strong) p-4">
            <h4 className="eyebrow">Anotações do condutor</h4>
            <div><span className="mb-1 block text-sm font-semibold text-(--forest)">Comprariam</span>
              <Choice<BuyMode> label="Como comprariam" options={BUY_MODES.map((k) => ({ key: k, label: BUY_MODE_LABEL[k] }))} value={value.buyMode} onPick={(k) => set({ buyMode: k })} /></div>
            {concept.offers.length > 1 && (
              <div><span className="mb-1 block text-sm font-semibold text-(--forest)">Quem decide</span>
                <Choice<SameDecider> label="Quem decide a compra" options={SAME_DECIDER.map((k) => ({ key: k, label: SAME_DECIDER_LABEL[k] }))} value={value.sameDecider} onPick={(k) => set({ sameDecider: k })} /></div>
            )}
            <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Quem compraria</span><input className="input w-full" value={value.buyer} maxLength={400} onChange={(e) => set({ buyer: e.target.value })} placeholder="Cargo ou área, nas palavras do cliente" /></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">O que falta ou sobra</span><textarea className="input min-h-16 w-full" value={value.missing} maxLength={600} onChange={(e) => set({ missing: e.target.value })} /></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">O que impediria de avançar</span><textarea className="input min-h-16 w-full" value={value.barrier} maxLength={600} onChange={(e) => set({ barrier: e.target.value })} /></label>
            {commercial && (
              <div className="space-y-3 border-t border-(--line) pt-3">
                <h5 className="eyebrow">Modelo comercial e orçamento</h5>
                <div><span className="mb-1 block text-sm font-semibold text-(--forest)">Melhor forma de contratar</span>
                  <MultiChoice<PricingModel> label="Melhor forma de contratar" options={PRICING_MODELS.map((k) => ({ key: k, label: PRICING_MODEL_LABEL[k] }))} value={value.pricingModels} onChange={(k) => set({ pricingModels: k })} /></div>
                <div><span className="mb-1 block text-sm font-semibold text-(--forest)">De onde sairia o orçamento</span>
                  <MultiChoice<BudgetSource> label="De onde sairia o orçamento" options={BUDGET_SOURCES.map((k) => ({ key: k, label: BUDGET_SOURCE_LABEL[k] }))} value={value.budgetSources} onChange={(k) => set({ budgetSources: k })} /></div>
                <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Depende de quê</span>
                  <textarea className="input min-h-16 w-full" value={value.dependsOn} maxLength={600} onChange={(e) => set({ dependsOn: e.target.value })} placeholder="Ex.: conforme a forma de cobrar, entra no orçamento de TI ou no da produção" /></label>
                <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">O que aceleraria o fechamento</span>
                  <textarea className="input min-h-16 w-full" value={value.accelerator} maxLength={600} onChange={(e) => set({ accelerator: e.target.value })} /></label>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
