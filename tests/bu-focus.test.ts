import { describe, expect, it } from "vitest";
import type { PitchData } from "../src/lib/book";
import { focusStatus, sortFocus, type FocusPitch } from "../src/lib/bu-focus";
import type { PitchScore } from "../src/lib/pitch-score";

const text = { dores: "dor", proposta_valor: "valor", pitch_abertura: "abertura" } as PitchData;
const score = (level: 0 | 1 | 2 | 3, extra: Partial<PitchScore> = {}): PitchScore => ({
  levels: { dor: level, proposta: level, prova: level, abertura: level, perguntas: level, clareza: level },
  reasons: {}, alerts: [], improvements: [], evaluator: "Claude", evaluatedAt: "2026-11-25", stale: false, ...extra,
});
const item = (offerName: string, extra: Partial<FocusPitch>): FocusPitch => ({
  segmentId: "s", offerId: offerName, offerName, segmentName: "Saúde", segmentVersion: text, buVersion: null, score: null, offerScore: null, offerClass: null, final: false, ...extra,
});

describe("pitches Foco da BU", () => {
  it("situação: sem pitch, sem nota, pela faixa, e alterado quando o texto mudou", () => {
    expect(focusStatus(item("a", { segmentVersion: null }))).toBe("sem");
    expect(focusStatus(item("b", {}))).toBe("sem_nota");
    expect(focusStatus(item("c", { score: score(1) }))).toBe("refazer");
    expect(focusStatus(item("d", { score: score(3) }))).toBe("pronto");
    expect(focusStatus(item("e", { score: score(3, { alerts: [{ tipo: "numero", texto: "x" }] }) }))).toBe("ajustar");
    expect(focusStatus(item("f", { score: score(1, { stale: true }) }))).toBe("alterado");
  });

  it("o texto da BU vale quando não há versão do segmento", () => {
    expect(focusStatus(item("g", { segmentVersion: null, buVersion: text, score: score(3) }))).toBe("pronto");
  });

  it("vale a nota da oferta; no empate, o pior pitch; o que está pronto vai para o fim", () => {
    const list = [
      item("pronto de oferta 95", { offerScore: 95, score: score(3) }), item("oferta sem nota", { score: score(1) }),
      item("80 pitch médio", { offerScore: 80, score: score(2) }), item("80 pitch ruim", { offerScore: 80, score: score(1) }),
      item("80 sem nota", { offerScore: 80 }), item("80 sem pitch", { offerScore: 80, segmentVersion: null }),
      item("90 pitch bom", { offerScore: 90, score: score(3, { alerts: [{ tipo: "numero", texto: "x" }] }) }),
    ];
    expect(sortFocus(list).map((p) => p.offerName)).toEqual(["90 pitch bom", "80 sem pitch", "80 sem nota", "80 pitch ruim", "80 pitch médio", "oferta sem nota", "pronto de oferta 95"]);
  });
});
