import { describe, expect, it } from "vitest";
import type { PitchData } from "../src/lib/book";
import type { FocusPitch } from "../src/lib/bu-focus";
import { addFocusCard, addFocusList, FOCUS_FIELDS, focusCardRows } from "../src/lib/bu-focus-export";
import { newWorkbook, toXlsxBuffer } from "../src/lib/exports";
import { canReevaluate } from "../src/lib/pitch-reevaluate";

const text = { dores: "dor do hospital", proposta_valor: "valor", pitch_abertura: "abertura", cases: [{ cliente: "Cliente A", desafio: "", solucao: "", resultado: "20% de economia" }], ticket_medio: 1500, modelo_receita: "Recorrente" } as unknown as PitchData;
const pitch = (extra: Partial<FocusPitch> = {}): FocusPitch => ({
  segmentId: "s", offerId: "o", offerName: "Etiquetas", segmentName: "Saúde", segmentVersion: text, buVersion: null, final: false,
  score: { levels: { dor: 3, proposta: 3, prova: 3, abertura: 3, perguntas: 3, clareza: 3 }, reasons: { dor: "dor clara" }, alerts: [{ tipo: "numero", texto: "conferir 20%" }], improvements: ["encurtar"], evaluator: "IA", evaluatedAt: "2026-12-14", stale: false },
  ...extra,
});
const at = (row: [string, unknown][], label: string) => row.find(([l]) => l === label)?.[1];

describe("exportação dos pitches do head", () => {
  it("leva nota, alertas, texto em uso e cases", () => {
    const rows = focusCardRows(pitch(), "Foco");
    expect(at(rows, "Nota")).toBe(100);
    expect(at(rows, "Texto em uso")).toBe("Versão do segmento");
    expect(at(rows, "Alertas")).toContain("conferir 20%");
    expect(at(rows, "Cases")).toContain("Cliente A");
    expect(at(rows, "Por quê: Dor e alvo")).toBe("dor clara");
  });

  it("sem pitch e sem nota não quebra", () => {
    const rows = focusCardRows(pitch({ segmentVersion: null, score: null }), "Apoio");
    expect(at(rows, "Situação")).toBe("Sem pitch");
    expect(at(rows, "Nota")).toBe("");
    expect(at(rows, "Principais dores")).toBe("");
  });

  it("gera a planilha da lista e a de um pitch", async () => {
    const wb = newWorkbook();
    addFocusList(wb, [pitch(), pitch({ offerId: "p", offerName: "Ribbons" })], "Foco");
    addFocusCard(wb, pitch(), "Foco");
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Pitches Foco", "Pitch"]);
    expect(wb.worksheets[0]!.rowCount).toBe(3);
    expect(wb.worksheets[0]!.columnCount).toBe(FOCUS_FIELDS.length);
    expect((await toXlsxBuffer(wb)).byteLength).toBeGreaterThan(0);
  });
});

describe("quem pode pedir a reavaliação", () => {
  const who = { active: true, role: "head", isOfferHead: false, isSegmentLeader: false, directorsEnabled: false };
  it("head só nas ofertas da própria BU; Diretoria sempre; líder só com a área dos diretores ligada", () => {
    expect(canReevaluate(who)).toBe(false);
    expect(canReevaluate({ ...who, isOfferHead: true })).toBe(true);
    expect(canReevaluate({ ...who, role: "admin" })).toBe(true);
    expect(canReevaluate({ ...who, isSegmentLeader: true })).toBe(false);
    expect(canReevaluate({ ...who, isSegmentLeader: true, directorsEnabled: true })).toBe(true);
    expect(canReevaluate({ ...who, role: "admin", active: false })).toBe(false);
  });
});
