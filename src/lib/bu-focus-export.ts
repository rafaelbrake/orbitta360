import { effectivePitch } from "@/lib/book";
import { FOCUS_STATUS, focusStatus, type FocusPitch } from "@/lib/bu-focus";
import { addTable } from "@/lib/exports";
import { fmtTicket } from "@/lib/offers";
import { employeesLabel, formatCases } from "@/lib/pitch";
import { ALERT_LABEL, CRITERIA, pointsOf, scoreTotal } from "@/lib/pitch-score";
import type ExcelJS from "exceljs";

type Cell = string | number | null;
export interface ExportField { label: string; width: number; wrap?: boolean; value: (p: FocusPitch, list: string) => Cell }

const text = (p: FocusPitch) => effectivePitch(p.buVersion, p.segmentVersion);
const field = (label: string, width: number, pick: (t: NonNullable<ReturnType<typeof text>["pitch"]>) => Cell): ExportField =>
  ({ label, width, wrap: true, value: (p) => { const t = text(p).pitch; return t ? pick(t) : ""; } });

/** Colunas da exportação dos pitches do head: situação, nota e o texto que o vendedor vê. */
export const FOCUS_FIELDS: ExportField[] = [
  { label: "Segmento", width: 18, value: (p) => p.segmentName },
  { label: "Oferta", width: 36, wrap: true, value: (p) => p.offerName },
  { label: "Lista", width: 8, value: (_p, list) => list },
  { label: "Situação", width: 20, value: (p) => FOCUS_STATUS[focusStatus(p)].label },
  { label: "Nota", width: 7, value: (p) => (p.score ? scoreTotal(p.score.levels) : "") },
  { label: "A nota é do texto atual?", width: 12, value: (p) => (p.score ? (p.score.stale ? "Não" : "Sim") : "") },
  { label: "Texto em uso", width: 18, value: (p) => ({ lider: "Versão do segmento", head: "Texto da BU", none: "Sem pitch" })[text(p).source ?? "none"] },
  { label: "Alertas", width: 40, wrap: true, value: (p) => (p.score?.alerts ?? []).map((a) => `${ALERT_LABEL[a.tipo]}: ${a.texto}`).join("\n") },
  { label: "O que melhorar", width: 50, wrap: true, value: (p) => (p.score?.improvements ?? []).map((x, i) => `${i + 1}. ${x}`).join("\n") },
  ...CRITERIA.map((c): ExportField => ({ label: `${c.label} (de ${c.max})`, width: 12, value: (p) => (p.score ? pointsOf(c.key, p.score.levels[c.key]) : "") })),
  field("Descrição da oferta", 45, (t) => t.descricao ?? ""),
  field("Principais dores", 45, (t) => t.dores ?? ""),
  field("Proposta de valor", 45, (t) => t.proposta_valor ?? ""),
  field("Pitch de abertura", 55, (t) => t.pitch_abertura ?? ""),
  field("Pergunta 1", 35, (t) => t.pergunta_1 ?? ""),
  field("Pergunta 2", 35, (t) => t.pergunta_2 ?? ""),
  field("Pergunta 3", 35, (t) => t.pergunta_3 ?? ""),
  field("Cases", 55, (t) => formatCases(t.cases)),
  field("Perfil de cliente", 28, (t) => t.perfil_cliente ?? ""),
  field("Persona decisora", 24, (t) => t.persona_decisora ?? ""),
  field("Persona influenciadora", 24, (t) => t.persona_influenciadora ?? ""),
  field("Funcionários", 16, (t) => employeesLabel(t.funcionarios_min, t.funcionarios_max)),
  field("Modelo de receita", 16, (t) => t.modelo_receita ?? ""),
  field("Ticket médio", 18, (t) => fmtTicket(t.ticket_medio == null ? null : Number(t.ticket_medio), t.modelo_receita)),
];

/** Uma linha por pitch. */
export function addFocusList(wb: ExcelJS.Workbook, pitches: FocusPitch[], list: "Foco" | "Apoio") {
  addTable(wb, `Pitches ${list}`, FOCUS_FIELDS.map((f) => ({ header: f.label, width: f.width, wrap: f.wrap })), pitches.map((p) => FOCUS_FIELDS.map((f) => f.value(p, list))));
}

/** Um pitch só, em pé (campo e conteúdo), com o porquê de cada critério. */
export function focusCardRows(p: FocusPitch, list: "Foco" | "Apoio"): [string, Cell][] {
  const rows = FOCUS_FIELDS.map((f): [string, Cell] => [f.label, f.value(p, list)]);
  for (const c of CRITERIA) if (p.score?.reasons[c.key]) rows.push([`Por quê: ${c.label}`, p.score.reasons[c.key]!]);
  return rows;
}

export function addFocusCard(wb: ExcelJS.Workbook, p: FocusPitch, list: "Foco" | "Apoio") {
  addTable(wb, "Pitch", [{ header: "Campo", width: 30, wrap: true }, { header: "Conteúdo", width: 100, wrap: true }], focusCardRows(p, list));
}
