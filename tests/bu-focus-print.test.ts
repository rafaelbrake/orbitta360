import { describe, expect, it } from "vitest";
import { selectPrintPitches, type FocusPitch } from "../src/lib/bu-focus";
import { canReevaluate } from "../src/lib/pitch-reevaluate";

const item = (offerId: string, segmentId = "s") => ({ offerId, segmentId }) as FocusPitch;
const foco = [item("a"), item("b")], apoio = [item("c")];

describe("PDF dos pitches do head", () => {
  it("imprime a lista da aba", () => {
    expect(selectPrintPitches(foco, apoio, {})).toMatchObject({ list: "Foco", single: false, pitches: foco });
    expect(selectPrintPitches(foco, apoio, { aba: "apoio" })).toMatchObject({ list: "Apoio", pitches: apoio });
  });

  it("imprime um pitch só, de qualquer lista", () => {
    expect(selectPrintPitches(foco, apoio, { oferta: "c", segmento: "s" })).toMatchObject({ list: "Apoio", single: true, pitches: apoio });
  });

  it("oferta ou segmento que não são da BU não trazem nada", () => {
    expect(selectPrintPitches(foco, apoio, { oferta: "a", segmento: "outro" }).pitches).toEqual([]);
    expect(selectPrintPitches(foco, apoio, { oferta: "a" }).pitches).toEqual([]);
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
