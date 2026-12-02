import { Icon } from "@/components/Icon";

/** Primeiro passo de um novo cadastro por segmento: escolher o segmento (a tela recarrega com `?segmento=`). */
export function SegmentPicker({ segments, noun }: { segments: { id: string; name: string }[]; noun: string }) {
  return (
    <form method="get" className="card max-w-xl !p-5">
      <label className="label" htmlFor="pick-seg">Para qual segmento é {noun}?</label>
      <div className="flex flex-wrap gap-3">
        <select id="pick-seg" name="segmento" required defaultValue="" className="input min-w-60 flex-1">
          <option value="" disabled>Escolha o segmento…</option>
          {segments.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button type="submit" className="btn btn-primary">Continuar<Icon name="arrow_forward" size={18} /></button>
      </div>
    </form>
  );
}
