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
  segmentId: "s", offerId: offerName, offerName, segmentName: "Saúde", segmentVersion: text, buVersion: null, score: null, final: false, ...extra,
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

  it("a maior nota vem primeiro; sem nota depois; o que está pronto por último", () => {
    const list = [
      item("pronto", { score: score(3) }), item("baixa", { score: score(1) }), item("sem pitch", { segmentVersion: null }), item("sem nota", {}),
      item("media", { score: score(2, { stale: true }) }), item("com alerta", { score: score(3, { alerts: [{ tipo: "numero", texto: "x" }] }) }),
    ];
    expect(sortFocus(list).map((p) => p.offerName)).toEqual(["com alerta", "media", "baixa", "sem pitch", "sem nota", "pronto"]);
  });
});
