import { SubmitButton } from "@/components/SubmitButton";
import { FormFooter } from "@/components/ui";
import type { CardRow } from "@/lib/validation-data";

/** Cadastro de cartão de dor: o texto que o cliente lê nas entrevistas. */
export function CardForm({ mode, action, segmentId, segmentName, card, nextSort, cancelHref }: {
  mode: "new" | "edit"; action: (fd: FormData) => Promise<void>; segmentId: string; segmentName: string; card?: CardRow; nextSort: number; cancelHref: string;
}) {
  return (
    <form action={action}>
      {card && <input type="hidden" name="id" value={card.id} />}
      <input type="hidden" name="segment_id" value={segmentId} />
      <section className="card !p-5">
        <h2 className="mb-4">Cartão de dor</h2>
        <div className="grid gap-4 md:grid-cols-4">
          <div className="md:col-span-3">
            <span className="label">Segmento</span>
            <p className="input !flex items-center bg-(--brand-50) font-semibold">{segmentName}</p>
          </div>
          <div>
            <label className="label" htmlFor="k-sort">Ordem</label>
            <input id="k-sort" name="sort" inputMode="numeric" defaultValue={card?.sort ?? nextSort} className="input" />
          </div>
          <div className="md:col-span-4">
            <label className="label" htmlFor="k-text">Texto do cartão *</label>
            <textarea id="k-text" name="text" required maxLength={400} defaultValue={card?.text} className="input min-h-24" />
            <p className="mt-1 text-xs text-(--ink-3)">É o que o cliente lê: na primeira pessoa e sem jargão.</p>
          </div>
          <div className="md:col-span-2">
            <label className="label" htmlFor="k-roles">Cargos que mais sentem <span className="font-normal text-(--ink-3)">· interno</span></label>
            <input id="k-roles" name="roles" maxLength={300} defaultValue={card?.roles} className="input" />
          </div>
          <div className="md:col-span-2">
            <label className="label" htmlFor="k-sources">Pitches que alimentam o cartão <span className="font-normal text-(--ink-3)">· interno</span></label>
            <input id="k-sources" name="sources" maxLength={600} defaultValue={card?.sources} className="input" />
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-(--line-strong) bg-white px-3 py-2 text-sm font-medium md:col-span-2 md:w-fit">
            <input type="checkbox" name="active" defaultChecked={card ? card.active : true} className="size-4" /> Usar nas entrevistas
          </label>
        </div>
        <p className="mt-3 text-xs text-(--ink-3)">Cargos e pitches são anotações internas: o cliente não vê. Mudanças valem para as próximas entrevistas.</p>
      </section>
      <FormFooter cancelHref={cancelHref} cancelLabel={mode === "new" ? "Cancelar" : "Voltar à lista"}>
        <SubmitButton>{mode === "new" ? "Cadastrar cartão" : "Salvar alterações"}</SubmitButton>
      </FormFooter>
    </form>
  );
}
