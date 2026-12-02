import { describe, expect, it } from "vitest";
import { parseCardForm, parseConceptForm } from "@/lib/validation-form";

const form = (entries: [string, string][]) => { const fd = new FormData(); for (const [k, v] of entries) fd.append(k, v); return fd; };

describe("formulário de combinação", () => {
  it("lê os campos, os nomes (até 4) e as ofertas pela ordem da tela", () => {
    const r = parseConceptForm(form([
      ["segment_id", "seg"], ["id", "abc"], ["title", " Paciente Seguro "], ["card_id", ""], ["for_whom", "CTO"], ["sort", "3"], ["active", "on"],
      ["names", "A\n\n  B  \nC\nD\nE"],
      ["offer_id", "o1"], ["offer_role", "entrada"], ["offer_label", "Prontuário"], ["offer_blurb", "tudo num lugar"],
      ["offer_id", "o2"], ["offer_role", "chefe"], ["offer_label", ""], ["offer_blurb", ""],
    ]));
    expect(r.segmentId).toBe("seg");
    expect(r.id).toBe("abc");
    expect(r.input.cardId).toBeNull();
    expect(r.input.active).toBe(true);
    expect(r.input.sort).toBe(3);
    expect(r.input.names).toEqual(["A", "B", "C", "D"]);
    expect(r.input.offers).toEqual([
      { offerId: "o1", role: "entrada", label: "Prontuário", blurb: "tudo num lugar" },
      { offerId: "o2", role: "complemento", label: "", blurb: "" }, // papel inválido vira complemento
    ]);
  });

  it("cadastro novo: sem id, caixa desmarcada = desativada, ordem em branco ou inválida = fim da lista", () => {
    for (const sort of ["", "abc", "-1", "12345", "1.5"]) {
      const r = parseConceptForm(form([["segment_id", "seg"], ["title", "x"], ["sort", sort]]));
      expect(r.id).toBeNull();
      expect(r.input.active).toBe(false);
      expect(r.input.sort).toBeNull();
      expect(r.input.offers).toEqual([]);
    }
  });
});

describe("formulário de cartão", () => {
  it("lê texto, cargos, pitches, ordem e situação", () => {
    const r = parseCardForm(form([["segment_id", "seg"], ["id", "k1"], ["text", "Ruptura"], ["roles", "CFO"], ["sources", "A, B"], ["sort", "0"], ["active", "on"]]));
    expect(r).toEqual({ segmentId: "seg", id: "k1", input: { text: "Ruptura", roles: "CFO", sources: "A, B", active: true, sort: 0 } });
  });
});
