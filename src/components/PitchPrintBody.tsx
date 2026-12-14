import type { PitchData } from "@/lib/book";
import { fmtTicket } from "@/lib/offers";
import { employeesLabel } from "@/lib/pitch";

export function PrintBlock({ title, children }: { title: string; children: React.ReactNode }) {
  if (!children) return null;
  return <section className="break-inside-avoid"><h3 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-(--brand-800)">{title}</h3><div className="text-[13px] leading-relaxed">{children}</div></section>;
}
export const PrintText = ({ v }: { v: string | null | undefined }) => ((v ?? "").trim() ? <p className="whitespace-pre-wrap">{v}</p> : null);

/** Texto do pitch em formato de impressão. Modelo e ticket da oferta completam o que o pitch não traz. */
export function PitchBody({ pitch: p, revenueModel = null, ticket: offerTicket = null }: { pitch: PitchData | null; revenueModel?: string | null; ticket?: number | null }) {
  if (!p) return <p className="rounded-lg border border-dashed border-(--line-strong) p-4 text-sm text-(--ink-3)">O pitch desta oferta ainda não foi escrito.</p>;
  const questions = [p.pergunta_1, p.pergunta_2, p.pergunta_3].filter((q) => (q ?? "").trim());
  const people = [["Perfil de cliente", p.perfil_cliente], ["Decisor", p.persona_decisora], ["Influenciador", p.persona_influenciadora]].filter(([, v]) => (v ?? "").trim());
  const size = employeesLabel(p.funcionarios_min, p.funcionarios_max);
  const model = p.modelo_receita ?? revenueModel;
  const ticket = p.ticket_medio ?? offerTicket;
  return (
    <div className="grid gap-4">
      <PrintBlock title="Dores do cliente"><PrintText v={p.dores} /></PrintBlock>
      <PrintBlock title="Proposta de valor"><PrintText v={p.proposta_valor} /></PrintBlock>
      <PrintBlock title="Como abrir a conversa"><PrintText v={p.pitch_abertura} /></PrintBlock>
      {questions.length > 0 && <PrintBlock title="Perguntas de descoberta"><ol className="ml-4 list-decimal space-y-1">{questions.map((q, i) => <li key={i}>{q}</li>)}</ol></PrintBlock>}
      {(p.cases ?? []).length > 0 && (
        <PrintBlock title="Cases de sucesso">
          <div className="space-y-2">
            {(p.cases ?? []).map((c, i) => (
              <div key={i} className="break-inside-avoid rounded-lg border border-(--line) bg-(--brand-50) p-3">
                {c.cliente && <div className="font-semibold">{c.cliente}</div>}
                {c.desafio && <p><b>Desafio:</b> {c.desafio}</p>}
                {c.solucao && <p><b>Solução:</b> {c.solucao}</p>}
                {c.resultado && <p><b>Resultado:</b> {c.resultado}</p>}
              </div>
            ))}
          </div>
        </PrintBlock>
      )}
      {(people.length > 0 || size !== "—") && (
        <PrintBlock title="Para quem vender">
          <ul className="space-y-0.5">
            {people.map(([k, v]) => <li key={k as string}><b>{k}:</b> {v}</li>)}
            {size !== "—" && <li><b>Porte (funcionários):</b> {size}</li>}
          </ul>
        </PrintBlock>
      )}
      {(model || ticket != null) && <PrintBlock title="Modelo e ticket"><p>{[model, ticket != null ? fmtTicket(Number(ticket), model) : null].filter(Boolean).join(" · ")}</p></PrintBlock>}
    </div>
  );
}
