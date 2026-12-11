import type { PitchValues } from "@/components/PitchForm";
import type { PitchData } from "@/lib/book";

/** Ficha do pitch para o formulário; sem pitch, descrição, modelo e ticket vêm do cadastro da oferta. */
export const toPitchValues = (p: PitchData | null, offer: { description: string | null; revenue_model: string | null; ticket_medio: number | null }): PitchValues => ({
  descricao: p ? (p.descricao ?? "") : (offer.description ?? ""),
  dores: p?.dores ?? "", proposta_valor: p?.proposta_valor ?? "", pitch_abertura: p?.pitch_abertura ?? "",
  pergunta_1: p?.pergunta_1 ?? "", pergunta_2: p?.pergunta_2 ?? "", pergunta_3: p?.pergunta_3 ?? "",
  cases: p?.cases ?? [],
  perfil_cliente: p?.perfil_cliente ?? "", persona_decisora: p?.persona_decisora ?? "", persona_influenciadora: p?.persona_influenciadora ?? "",
  funcionarios_min: p?.funcionarios_min != null ? String(p.funcionarios_min) : "", funcionarios_max: p?.funcionarios_max != null ? String(p.funcionarios_max) : "",
  modelo_receita: p ? (p.modelo_receita ?? "") : (offer.revenue_model ?? ""),
  ticket_medio: p ? (p.ticket_medio != null ? String(Number(p.ticket_medio)) : "") : (offer.ticket_medio != null ? String(offer.ticket_medio) : ""),
});
