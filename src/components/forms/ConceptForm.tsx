import { ConceptOffersField, type OfferLine } from "@/components/ConceptOffersField";
import { SubmitButton } from "@/components/SubmitButton";
import { FormFooter } from "@/components/ui";
import type { CardRow, ConceptRow, SegmentOffer } from "@/lib/validation-data";

/** Cadastro de combinação (jogada) a testar com clientes. `concept` preenche o formulário; `id` só existe ao editar. */
export function ConceptForm({ mode, action, segmentId, segmentName, concept, id, cards, offers, nextSort, cancelHref }: {
  mode: "new" | "edit"; action: (fd: FormData) => Promise<void>; segmentId: string; segmentName: string; concept?: ConceptRow; id?: string;
  cards: CardRow[]; offers: SegmentOffer[]; nextSort: number; cancelHref: string;
}) {
  const lines = (concept?.offers ?? []).filter((o) => o.active).map((o): OfferLine => ({ offerId: o.offerId, role: o.role, label: o.label, blurb: o.blurb }));
  const known = Object.fromEntries((concept?.offers ?? []).map((o) => [o.offerId, `${o.buCode} · ${o.name}`]));
  return (
    <form action={action}>
      {id && <input type="hidden" name="id" value={id} />}
      <input type="hidden" name="segment_id" value={segmentId} />
      <section className="card !p-5">
        <h2 className="mb-4">Combinação</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <div>
            <span className="label">Segmento</span>
            <p className="input !flex items-center bg-(--brand-50) font-semibold">{segmentName}</p>
          </div>
          <div className="md:col-span-2">
            <label className="label" htmlFor="c-title">Título *</label>
            <input id="c-title" name="title" required maxLength={200} defaultValue={concept?.title} className="input" />
            <p className="mt-1 text-xs text-(--ink-3)">Curto e sem marca: o cliente lê o título.</p>
          </div>
          <div>
            <label className="label" htmlFor="c-sort">Ordem</label>
            <input id="c-sort" name="sort" inputMode="numeric" defaultValue={concept?.sort ?? nextSort} className="input" />
          </div>
          <div className="md:col-span-4">
            <label className="label" htmlFor="c-card">Aparece quando o cliente põe no topo o cartão <span className="font-normal text-(--ink-3)">· opcional</span></label>
            <select id="c-card" name="card_id" defaultValue={concept?.cardId ?? ""} className="input">
              <option value="">Nenhum em especial</option>
              {cards.map((c) => <option key={c.id} value={c.id}>{c.text.length > 120 ? `${c.text.slice(0, 120)}…` : c.text}</option>)}
            </select>
          </div>
          <div className="md:col-span-4">
            <label className="label" htmlFor="c-for">Para quem</label>
            <input id="c-for" name="for_whom" maxLength={400} defaultValue={concept?.forWhom} className="input" />
          </div>
          <div className="md:col-span-4">
            <label className="label" htmlFor="c-problem">O problema</label>
            <textarea id="c-problem" name="problem" maxLength={600} defaultValue={concept?.problem} className="input min-h-20" />
          </div>
          <div className="md:col-span-2">
            <label className="label" htmlFor="c-how">Como funcionaria <span className="font-normal text-(--ink-3)">· um ponto por linha, até três</span></label>
            <textarea id="c-how" name="how_points" maxLength={1200} defaultValue={concept?.howPoints} className="input min-h-28" />
          </div>
          <div className="md:col-span-2">
            <label className="label" htmlFor="c-changes">O que muda</label>
            <textarea id="c-changes" name="changes" maxLength={600} defaultValue={concept?.changes} className="input min-h-28" />
          </div>
          <div className="md:col-span-4">
            <label className="label" htmlFor="c-names">Nomes candidatos <span className="font-normal text-(--ink-3)">· um por linha, até quatro; a ordem muda de uma entrevista para outra</span></label>
            <textarea id="c-names" name="names" defaultValue={concept?.names.join("\n")} className="input min-h-24" />
          </div>
          <div className="md:col-span-4"><ConceptOffersField offers={offers} initial={lines} knownNames={known} /></div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-(--line-strong) bg-white px-3 py-2 text-sm font-medium md:col-span-2 md:w-fit">
            <input type="checkbox" name="active" defaultChecked={concept ? concept.active : true} className="size-4" /> Usar nas entrevistas
          </label>
        </div>
        <p className="mt-3 text-xs text-(--ink-3)">Os cartões de combinação não levam número, marca nem preço. Mudanças valem para as próximas entrevistas; as respostas já dadas ficam como estão.</p>
      </section>
      <FormFooter cancelHref={cancelHref} cancelLabel={mode === "new" ? "Cancelar" : "Voltar à lista"}>
        <SubmitButton>{mode === "new" ? "Cadastrar combinação" : "Salvar alterações"}</SubmitButton>
      </FormFooter>
    </form>
  );
}
