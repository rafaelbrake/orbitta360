import { describe, expect, it } from "vitest";
import {
  CONVERSATION_COMBOS, COVERAGE_TARGET, PRICING_MODELS, answerLabel, pickKnown, surveyBoardFrom, GOAL, TOP, defaultSurveyOptions, groupByProfile, optionLines, offerDetailOpen, orderConceptsForSurvey, planConversationConcepts, surveyAnswers, surveyStateFrom, topCards, UFS, boardToAnswers, buildBoard, emptyBoard, moveCard, orderConcepts, painBand, progressOf, seededOrder, shiftCard, summarizeCards, summarizeConcepts, columnOf, clip, type AnswerRow,
} from "../src/lib/validation";
import { buildReport } from "../src/lib/validation-report";

const IDS = ["a", "b", "c", "d", "e"];
const ans = (cardId: string, position: AnswerRow["position"], rank: number | null = null, comment = ""): AnswerRow => ({ cardId, position, rank, comment });

describe("painel de cartões", () => {
  it("monta o painel: o que não foi respondido fica por posicionar e “acontece” segue a ordem salva", () => {
    const b = buildBoard(IDS, [ans("c", "acontece", 1), ans("a", "acontece", 2), ans("b", "nao_acontece"), ans("e", "nao_sei")]);
    expect(b).toEqual({ pending: ["d"], acontece: ["c", "a"], nao_acontece: ["b"], nao_sei: ["e"] });
  });

  it("move entre colunas e dentro da coluna sem alterar o painel original", () => {
    const b = buildBoard(IDS, []);
    const b2 = moveCard(moveCard(moveCard(b, "a", "acontece"), "b", "acontece"), "c", "acontece", 0);
    expect(b2.acontece).toEqual(["c", "a", "b"]);
    expect(b.pending).toEqual(IDS); // o original não mudou
    expect(moveCard(b2, "b", "nao_sei").acontece).toEqual(["c", "a"]);
    expect(moveCard(b2, "a", "pending").pending).toEqual(["d", "e", "a"]);
    expect(moveCard(b2, "zzz", "acontece")).toBe(b2); // cartão desconhecido: nada muda
    expect(moveCard(b2, "a", "acontece", 99).acontece).toEqual(["c", "b", "a"]); // posição fora do limite vai para o fim
  });

  it("sobe e desce na ordem de importância, sem passar das pontas", () => {
    const b = moveCard(moveCard(moveCard(buildBoard(IDS, []), "a", "acontece"), "b", "acontece"), "c", "acontece");
    expect(shiftCard(b, "c", -1).acontece).toEqual(["a", "c", "b"]);
    expect(shiftCard(b, "a", -1)).toBe(b);
    expect(shiftCard(b, "c", 1)).toBe(b);
    expect(shiftCard(b, "a", 1).acontece).toEqual(["b", "a", "c"]);
  });

  it("converte o painel no que se grava: ordem 1..n só em “acontece”, comentário junto, nada para o que está por posicionar", () => {
    const b = moveCard(moveCard(moveCard(buildBoard(IDS, []), "b", "acontece"), "a", "acontece"), "c", "nao_acontece");
    expect(boardToAnswers(b, { a: "dói todo mês" })).toEqual([
      ans("b", "acontece", 1), ans("a", "acontece", 2, "dói todo mês"), ans("c", "nao_acontece"),
    ]);
    // ida e volta
    expect(buildBoard(IDS, boardToAnswers(b))).toEqual(b);
    expect(columnOf(b, "d")).toBe("pending");
    expect(columnOf(emptyBoard(), "x")).toBeNull();
  });
});

describe("combinações", () => {
  it("embaralha de forma estável: mesma semente, mesma ordem; sementes diferentes variam; nada se perde", () => {
    const names = ["A", "B", "C"];
    expect(seededOrder(names, "x")).toEqual(seededOrder(names, "x"));
    expect([...seededOrder(names, "x")].sort()).toEqual(names);
    const orders = new Set(Array.from({ length: 30 }, (_, i) => seededOrder(names, `entrevista-${i}`).join("")));
    expect(orders.size).toBeGreaterThan(2);
    expect(names).toEqual(["A", "B", "C"]); // não altera a lista original
  });

  it("combinações ligadas aos cartões do topo vêm primeiro e ficam sugeridas", () => {
    const board = moveCard(moveCard(buildBoard(IDS, []), "b", "acontece"), "d", "acontece");
    const list = orderConcepts([
      { id: "k1", cardId: "a", sort: 1 }, { id: "k2", cardId: "d", sort: 2 }, { id: "k3", cardId: "b", sort: 3 }, { id: "k4", cardId: null, sort: 4 },
    ], board);
    expect(list.map((c) => [c.id, c.suggested])).toEqual([["k3", true], ["k2", true], ["k1", false], ["k4", false]]);
  });

  it("uma combinação ligada ao cartão que ficou além do topo não é sugerida", () => {
    let board = buildBoard(IDS, []);
    for (const id of ["a", "b", "c", "d"]) board = moveCard(board, id, "acontece");
    const list = orderConcepts([{ id: "k", cardId: "d", sort: 1 }], board);
    expect(list[0].suggested).toBe(4 <= TOP);
  });
});

describe("roteiro enxuto da conversa", () => {
  const cards = ["c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8"];
  const concepts = cards.map((c, i) => ({ id: `k${i + 1}`, cardId: c, sort: i + 1 }));
  const placed = (acontece: string[], nao: string[] = []) => {
    let b = buildBoard(cards, []);
    for (const id of acontece) b = moveCard(b, id, "acontece");
    for (const id of nao) b = moveCard(b, id, "nao_acontece");
    return b;
  };
  const ids = (l: { id: string }[]) => l.map((c) => c.id);

  it("tem no máximo 5 combinações: as 3 do topo (sugeridas) e as demais das dores que acontecem", () => {
    const board = placed(["c5", "c2", "c7", "c1", "c3"]);
    const { main, extra } = planConversationConcepts(concepts, board, {});
    expect(main).toHaveLength(CONVERSATION_COMBOS);
    expect(ids(main).slice(0, 3)).toEqual(["k5", "k2", "k7"]);
    expect(main.slice(0, 3).every((c) => c.suggested)).toBe(true);
    expect(main.slice(3).some((c) => c.suggested)).toBe(false);
    expect(ids(main).slice(3).sort()).toEqual(["k1", "k3"]);
    expect(ids([...main, ...extra]).sort()).toEqual(concepts.map((c) => c.id).sort());
  });

  it("entre as demais dores que acontecem, puxa as menos testadas até agora (sem sorteio)", () => {
    const board = placed(["c1", "c2", "c3", "c4", "c5", "c6"]);
    const coverage = { k4: 4, k5: 0, k6: 1 };
    const { main } = planConversationConcepts(concepts, board, coverage);
    expect(ids(main)).toEqual(["k1", "k2", "k3", "k5", "k6"]);
    expect(ids(planConversationConcepts(concepts, board, coverage).main)).toEqual(ids(main)); // estável
  });

  it("combinação de dor que o cliente disse que não acontece só vem como opcional", () => {
    const board = placed(["c1"], ["c2", "c3"]);
    const { main, extra } = planConversationConcepts(concepts, board, {});
    expect(ids(main)).toContain("k1");
    expect(ids(main)).not.toContain("k2");
    expect(ids(main)).not.toContain("k3");
    expect(ids(extra)).toEqual(expect.arrayContaining(["k2", "k3"]));
  });

  it("completa com as menos testadas quando o cliente tem poucas dores que acontecem", () => {
    const { main } = planConversationConcepts(concepts, placed(["c1"]), { k2: 3, k3: 0, k4: 2 });
    expect(main).toHaveLength(CONVERSATION_COMBOS);
    expect(ids(main)[0]).toBe("k1");
    expect(ids(main)).toContain("k3");
  });

  it("o que já tem reação nunca sai do roteiro, e a cobertura alvo é de 3", () => {
    const board = placed(["c1", "c2", "c3"]);
    const { main } = planConversationConcepts(concepts, board, {}, new Set(["k8"]));
    expect(ids(main)).toContain("k8");
    expect(main.length).toBe(CONVERSATION_COMBOS + 1);
    expect(COVERAGE_TARGET).toBe(3);
  });

  it("com menos combinações que o roteiro, todas entram e não sobra opcional", () => {
    const { main, extra } = planConversationConcepts(concepts.slice(0, 3), placed(["c1"]), {});
    expect(main).toHaveLength(3);
    expect(extra).toHaveLength(0);
  });

  it("o detalhe por oferta só abre com “faz sentido” ou “em parte”, ou quando já há anotação", () => {
    expect(offerDetailOpen(null, false)).toBe(false);
    expect(offerDetailOpen("nao", false)).toBe(false);
    expect(offerDetailOpen("sim", false)).toBe(true);
    expect(offerDetailOpen("em_parte", false)).toBe(true);
    expect(offerDetailOpen("nao", true)).toBe(true);
  });
});

describe("resultados", () => {
  const rows = [
    { interviewId: "i1", ...ans("a", "acontece", 1, "sempre") }, { interviewId: "i1", ...ans("b", "nao_acontece") },
    { interviewId: "i2", ...ans("a", "acontece", 3) }, { interviewId: "i2", ...ans("b", "acontece", 1) },
    { interviewId: "i3", ...ans("a", "nao_sei") }, // entrevista não concluída: fora da conta
  ];
  it("conta por cartão só nas entrevistas concluídas", () => {
    const [a, b] = summarizeCards(["a", "b"], rows, new Set(["i1", "i2"]));
    expect(a).toMatchObject({ answered: 2, acontece: 2, naoSei: 0, top: 2, meanRank: 2, comments: ["sempre"] });
    expect(b).toMatchObject({ answered: 2, acontece: 1, naoAcontece: 1, top: 1, meanRank: 1 });
  });

  it("resume as reações: faz sentido, como compraria, votos de nome e as palavras do cliente", () => {
    const r = (o: Partial<Parameters<typeof summarizeConcepts>[1][number]>) => ({ interviewId: "i1", conceptId: "k", makesSense: null, buyMode: null, sameDecider: null, buyer: "", barrier: "", missing: "", preferredName: "", ownName: "", pricingModels: [], budgetSources: [], dependsOn: "", accelerator: "", ...o });
    const [s] = summarizeConcepts(["k"], [
      r({ makesSense: "sim", buyMode: "partes", preferredName: "B", buyer: "TI e Qualidade" }),
      r({ interviewId: "i2", makesSense: "em_parte", buyMode: "junto", preferredName: "B", ownName: "Paciente certo", barrier: "verba" }),
      r({ interviewId: "i9", makesSense: "nao", preferredName: "A" }), // fora
    ], new Set(["i1", "i2"]));
    expect(s).toMatchObject({ reactions: 2, sense: { sim: 1, em_parte: 1, nao: 0 }, buy: { junto: 1, partes: 1, nao_sei: 0 }, nameVotes: { B: 2 }, ownNames: ["Paciente certo"], buyers: ["TI e Qualidade"], barriers: ["verba"] });
  });

  it("por oferta da combinação: mantém, tiraria, não sei, e quem decide; e se a decisão é da mesma pessoa", () => {
    const r = (interviewId: string, sameDecider: "mesma" | "diferentes" | null) => ({ interviewId, conceptId: "k", makesSense: null, buyMode: null, sameDecider, buyer: "", barrier: "", missing: "", preferredName: "", ownName: "", pricingModels: [], budgetSources: [], dependsOn: "", accelerator: "" });
    const o = (interviewId: string, offerId: string, verdict: "faz_sentido" | "tirar" | "nao_sei" | null, decider = "", note = "") => ({ interviewId, conceptId: "k", offerId, verdict, decider, note });
    const [s] = summarizeConcepts(["k"], [r("i1", "diferentes"), r("i2", "diferentes"), r("i3", "mesma"), r("i9", "mesma")], new Set(["i1", "i2", "i3"]), [
      o("i1", "etiquetas", "faz_sentido", "Suprimentos"), o("i2", "etiquetas", "faz_sentido", "Enfermagem"), o("i3", "etiquetas", "nao_sei"),
      o("i1", "endpoints", "tirar", "TI", "não é nosso assunto aqui"), o("i2", "endpoints", "tirar"), o("i9", "endpoints", "tirar"), // i9 não concluída
      { ...o("i1", "ribbons", null), decider: " " },
    ]);
    expect(s.same).toEqual({ mesma: 1, diferentes: 2, nao_sei: 0 });
    expect(s.offers.etiquetas).toEqual({ fazSentido: 2, tirar: 0, naoSei: 1, deciders: ["Suprimentos", "Enfermagem"], notes: [] });
    expect(s.offers.endpoints).toEqual({ fazSentido: 0, tirar: 2, naoSei: 0, deciders: ["TI"], notes: ["não é nosso assunto aqui"] });
    expect(s.offers.ribbons).toEqual({ fazSentido: 0, tirar: 0, naoSei: 0, deciders: [], notes: [] });
  });

  it("meta de cinco entrevistas concluídas", () => {
    expect(progressOf(0)).toEqual({ done: 0, goal: GOAL, remaining: 5, reached: false });
    expect(progressOf(4).remaining).toBe(1);
    expect(progressOf(5).reached).toBe(true);
    expect(progressOf(7).remaining).toBe(0);
  });
});

describe("revisão das dores e textos", () => {
  it("faixa da dor pelo nível do critério “Dor e alvo”", () => {
    expect([3, 2, 1, 0, null, undefined].map(painBand)).toEqual(["A", "B", "C", "sem", "sem", "sem"]);
  });
  it("limpa e limita os textos", () => {
    expect(clip("  oi\r\nmundo  ", 100)).toBe("oi\nmundo");
    expect(clip("abcdef", 3)).toBe("abc");
    expect(clip(42, 3)).toBe("");
  });
});

describe("relatório em Markdown", () => {
  const cards = [{ id: "a", sort: 1, text: "Paciente identificado errado", roles: "Qualidade", sources: "Etiquetas", active: true }, { id: "b", sort: 2, text: "Sistema fora do ar", roles: "", sources: "", active: true }];
  const concepts = [{ id: "k", sort: 1, cardId: "a", title: "Paciente Seguro", forWhom: "", problem: "", howPoints: "", changes: "", names: ["A", "B"], active: true,
    offers: [{ offerId: "o1", name: "Cibersegurança - Gestão de Endpoints e Ativos", buCode: "CYB", role: "complemento" as const, label: "Gestão de computadores", blurb: "", description: "", active: true, sort: 1 }, { offerId: "o2", name: "Etiquetas", buCode: "LBL", role: "entrada" as const, label: "", blurb: "", description: "", active: true, sort: 0 }] }];
  const iv = (o: Partial<Parameters<typeof buildReport>[0]["interviews"][number]> = {}) => ({ id: "i1", heldOn: "2026-12-10", role: "Gerente de TI", orgType: "Hospital", orgSize: "", status: "concluida" as const, openNotes: "", quotes: "“fica parado”\nnão sabemos quanto custa", followUp: "Falar com a Qualidade", conductor: "Líder", createdAt: "", source: "entrevista" as const, surveyId: null, region: "", ...o });
  const stats = (n: number) => ({
    cardStats: summarizeCards(["a", "b"], [{ interviewId: "i1", ...ans("a", "acontece", 1, "toda semana") }, { interviewId: "i1", ...ans("b", "nao_acontece") }], new Set(["i1"])).slice(0, n),
    conceptStats: summarizeConcepts(["k"], [{ interviewId: "i1", conceptId: "k", makesSense: "sim", buyMode: "partes", sameDecider: "diferentes", buyer: "TI", barrier: "", missing: "", preferredName: "B", ownName: "Paciente certo", pricingModels: ["assinatura", "projeto"], budgetSources: ["ti"], dependsOn: "conforme a cobrança, TI ou produção", accelerator: "piloto de 60 dias" }], new Set(["i1"]),
      [{ interviewId: "i1", conceptId: "k", offerId: "o1", verdict: "tirar", decider: "Jurídico", note: "" }, { interviewId: "i1", conceptId: "k", offerId: "o2", verdict: "faz_sentido", decider: "", note: "" }]),
  });

  it("traz dores, combinações, nomes e frases, sem nome de cliente", () => {
    const md = buildReport({ segmentName: "Saúde", generatedOn: "10/12/2026", interviews: [iv()], cards, concepts, ...stats(2) });
    expect(md).toContain("# Validação com clientes: Saúde");
    expect(md).toContain("1 entrevista concluída");
    expect(md).toContain("- Gerente de TI, Hospital: 1");
    expect(md).toMatch(/\| Paciente identificado errado \| 1 \(100%\) \| 0 \| 0 \| 1 \| 1\.0 \|/);
    expect(md).toContain("toda semana");
    expect(md).toContain("### Paciente Seguro");
    expect(md).toContain("Nome preferido: B (1)");
    expect(md).toContain("“Paciente certo”");
    expect(md).toContain("“fica parado” (Gerente de TI, Hospital)");
    expect(md).toContain("Falar com a Qualidade");
    expect(md).toContain("Quem decide: A mesma pessoa decide tudo 0 · Pessoas diferentes decidem 1");
    expect(md).toContain("  - Gestão de computadores: faz sentido 0 · tiraria 1 · não sei 0 · decide: Jurídico");
    expect(md).toContain("  - Etiquetas: faz sentido 1 · tiraria 0 · não sei 0");
  });

  it("sem entrevistas concluídas, avisa em vez de montar tabelas vazias", () => {
    const md = buildReport({ segmentName: "Saúde", generatedOn: "10/12/2026", interviews: [], cards, concepts, cardStats: [], conceptStats: [] });
    expect(md).toContain("Nenhuma entrevista concluída ainda.");
    expect(md).not.toContain("| Cartão |");
  });
});


describe("pesquisa por link", () => {
  it("guarda a ordem só das até 3 escolhidas; o resto de “acontece” fica sem posição", () => {
    const positions = { a: "acontece", b: "acontece", c: "nao_acontece", d: "acontece", e: "acontece" } as const;
    const out = surveyAnswers(positions, ["d", "a", "c", "b", "e"], { a: "toda semana" });
    const by = Object.fromEntries(out.map((x) => [x.cardId, x]));
    expect(by.d.rank).toBe(1);
    expect(by.a).toMatchObject({ rank: 2, comment: "toda semana" });
    expect(by.c.rank).toBeNull(); // quem não acontece nunca tem posição, mesmo se estava na lista
    expect(by.b.rank).toBe(3); // c não acontece e é ignorada: b fica com a 3ª posição
    expect(by.e.rank).toBeNull(); // passou do limite de TOP: continua “acontece”, sem posição
    expect(out.filter((x) => x.rank !== null).length).toBeLessThanOrEqual(TOP);
    // a posição some se o cartão deixou de “acontecer”
    expect(surveyAnswers({ a: "nao_sei" }, ["a"]).find((x) => x.cardId === "a")?.rank).toBeNull();
    // repetidos não ocupam duas posições
    expect(surveyAnswers({ a: "acontece", b: "acontece" }, ["a", "a", "b"]).map((x) => x.rank)).toEqual([1, 2]);
  });

  it("devolve ao estado de tela o que foi gravado", () => {
    const st = surveyStateFrom([ans("a", "acontece", 2, "x"), ans("b", "acontece", 1), ans("c", "nao_sei"), ans("d", "acontece")]);
    expect(st.picks).toEqual(["b", "a"]);
    expect(st.positions).toEqual({ a: "acontece", b: "acontece", c: "nao_sei", d: "acontece" });
    expect(st.comments).toEqual({ a: "x" });
  });

  const concepts = [
    { id: "k1", cardId: "a", sort: 1 }, { id: "k2", cardId: "b", sort: 2 }, { id: "k3", cardId: "c", sort: 3 },
    { id: "k4", cardId: null, sort: 4 }, { id: "k5", cardId: "d", sort: 5 }, { id: "k6", cardId: "e", sort: 6 },
  ];
  const positions = { a: "acontece", b: "acontece", c: "nao_acontece", d: "acontece", e: "nao_sei" } as const;

  it("mostra todas as combinações; as ligadas ao que mais pesa vêm primeiro, depois as que acontecem, e as demais por último", () => {
    const o = orderConceptsForSurvey(concepts, positions, ["b", "a"], "resp-1");
    expect(o.map((c) => c.id).slice(0, 2)).toEqual(["k2", "k1"]); // na ordem das escolhas
    expect(o.slice(0, 2).every((c) => c.suggested)).toBe(true);
    expect(o[2].id).toBe("k5"); // “acontece”, mas não está entre as que mais pesam
    expect(o[2].suggested).toBe(false);
    expect(o).toHaveLength(concepts.length);
    expect(new Set(o.map((c) => c.id)).size).toBe(concepts.length);
    expect(o.slice(3).map((c) => c.id).sort()).toEqual(["k3", "k4", "k6"]);
  });

  it("a cauda muda de uma resposta para outra, mas é a mesma para a mesma resposta", () => {
    const tails = new Set<string>();
    for (let i = 0; i < 30; i++) tails.add(orderConceptsForSurvey(concepts, positions, ["b"], `resp-${i}`).slice(-3).map((c) => c.id).join());
    expect(tails.size).toBeGreaterThan(1); // ninguém fica sempre por último
    const again = (s: string) => orderConceptsForSurvey(concepts, positions, ["b"], s).map((c) => c.id).join();
    expect(again("resp-7")).toBe(again("resp-7"));
  });

  it("cruza por perfil, junta quem não informou e ordena pelo maior grupo", () => {
    const iv = [
      { id: "1", orgType: "Hospital", orgSize: "", region: "SP" }, { id: "2", orgType: " Hospital ", orgSize: "", region: "" },
      { id: "3", orgType: "Clínica", orgSize: "", region: "SP" },
    ];
    const answers = [
      { interviewId: "1", ...ans("a", "acontece", 1) }, { interviewId: "2", ...ans("a", "acontece", 2) }, { interviewId: "3", ...ans("a", "nao_acontece") },
      { interviewId: "3", ...ans("b", "acontece", 1) },
    ];
    const g = groupByProfile(iv, "orgType", ["a", "b"], answers);
    expect(g.map((x) => [x.key, x.interviewIds.length])).toEqual([["Hospital", 2], ["Clínica", 1]]);
    expect(g[0].cards.find((c) => c.cardId === "a")).toMatchObject({ acontece: 2, top: 2 });
    expect(topCards(g[0].cards).map((c) => c.cardId)).toEqual(["a"]);
    expect(topCards(g[1].cards).map((c) => c.cardId)).toEqual(["b"]);
    expect(groupByProfile(iv, "orgSize", ["a"], answers).map((x) => x.key)).toEqual(["Não informado"]);
    expect(groupByProfile(iv, "region", ["a"], answers).map((x) => [x.key, x.interviewIds.length])).toEqual([["SP", 2], ["Não informado", 1]]);
  });

  it("sugere opções por segmento, aceita só linhas limpas e sem repetição, e conhece os estados", () => {
    expect(defaultSurveyOptions("Saúde").orgTypes).toContain("Hospital");
    expect(defaultSurveyOptions("Varejo (inclui Atacado)").orgTypes).toContain("Supermercado ou alimentar");
    expect(defaultSurveyOptions("Governo").orgSizes).toContain("Até 100 servidores");
    expect(defaultSurveyOptions("Educação").orgTypes).toContain("Outro");
    expect(optionLines(" Hospital \n\nClínica\nHospital\n")).toEqual(["Hospital", "Clínica"]);
    expect(optionLines("a\nb\nc", 2)).toEqual(["a", "b"]);
    expect(UFS).toHaveLength(27);
  });

  it("o relatório separa a pesquisa, cruza por perfil e lista as dores que faltaram", () => {
    const cards = [{ id: "a", sort: 1, text: "Paciente identificado errado", roles: "", sources: "", active: true }];
    const mk = (id: string, orgType: string, openNotes = "") => ({ id, heldOn: "2026-12-10", role: "Gerente", orgType, orgSize: "", status: "concluida" as const, openNotes, quotes: "", followUp: "", conductor: "", createdAt: "", source: "pesquisa" as const, surveyId: "s", region: "" });
    const ivs = [mk("1", "Hospital", "Falta de visibilidade dos leitos"), mk("2", "Clínica")];
    const answers = [{ interviewId: "1", ...ans("a", "acontece", 1) }, { interviewId: "2", ...ans("a", "nao_acontece") }];
    const md = buildReport({
      segmentName: "Saúde", generatedOn: "10/12/2026", interviews: ivs, cards, concepts: [], origem: "pesquisa",
      cardStats: summarizeCards(["a"], answers, new Set(["1", "2"])), conceptStats: [], profiles: [{ title: "Por tipo de instituição", groups: groupByProfile(ivs, "orgType", ["a"], answers) }],
    });
    expect(md).toContain("2 respostas enviadas");
    expect(md).toContain("## Por tipo de instituição");
    expect(md).toContain("| Hospital | 1 | Paciente identificado errado (1 · 1/1) |");
    expect(md).toContain("Grupos com poucas respostas");
    expect(md).toContain("## Dores que não estavam nos cartões");
    expect(md).toContain("Falta de visibilidade dos leitos (Gerente, Hospital)");
  });
});

describe("modelo comercial, cartão em branco e pesquisa enxuta", () => {
  const r = (o: Partial<Parameters<typeof summarizeConcepts>[1][number]>) => ({ interviewId: "i1", conceptId: "k", makesSense: null, buyMode: null, sameDecider: null, buyer: "", barrier: "", missing: "", preferredName: "", ownName: "", pricingModels: [], budgetSources: [], dependsOn: "", accelerator: "", ...o });

  it("conta quem citou cada forma de contratar e cada origem de orçamento, e guarda o “depende” e o que aceleraria", () => {
    const [s] = summarizeConcepts(["k"], [
      r({ makesSense: "sim", pricingModels: ["assinatura", "projeto"], budgetSources: ["ti"], dependsOn: "conforme a cobrança, TI ou produção", accelerator: "piloto de 60 dias" }),
      r({ interviewId: "i2", makesSense: "em_parte", pricingModels: ["assinatura"], budgetSources: ["ti", "negocio"], accelerator: " " }),
      r({ interviewId: "i9", pricingModels: ["uso"] }), // fora
    ], new Set(["i1", "i2"]));
    expect(s.pricing).toMatchObject({ assinatura: 2, projeto: 1, uso: 0 });
    expect(s.budget).toMatchObject({ ti: 2, negocio: 1, investimento: 0 });
    expect(s.dependsOn).toEqual(["conforme a cobrança, TI ou produção"]);
    expect(s.accelerators).toEqual(["piloto de 60 dias"]);
  });

  it("pickKnown aceita só opções conhecidas, sem repetir e na ordem da lista", () => {
    expect(pickKnown(PRICING_MODELS, ["projeto", "barato", "assinatura", "projeto"])).toEqual(["assinatura", "projeto"]);
    expect(pickKnown(PRICING_MODELS, "assinatura")).toEqual([]);
    expect(pickKnown(PRICING_MODELS, null)).toEqual([]);
  });

  it("a pesquisa monta o mesmo roteiro curto: dores que mais pesam primeiro, depois as menos vistas, e o resto opcional", () => {
    const cardIds = ["a", "b", "c", "d", "e"];
    const positions = { a: "acontece", b: "acontece", c: "nao_acontece", d: "acontece", e: "nao_sei" } as const;
    const board = surveyBoardFrom(cardIds, positions, ["d"]);
    expect(board.acontece).toEqual(["d", "a", "b"]); // o que mais pesa primeiro, depois os demais na ordem dos cartões
    expect(board.nao_acontece).toEqual(["c"]);
    expect(board.nao_sei).toEqual(["e"]);
    const concepts = cardIds.map((cardId, i) => ({ id: `k${cardId}`, cardId, sort: i }));
    const plan = planConversationConcepts(concepts, board, { ka: 5, kb: 0 }, new Set(), 3, 1);
    expect(plan.main.map((c) => c.id)).toEqual(["kd", "kb", "ka"]); // kd é o único destacado; entre as demais que acontecem, kb tem menos reações que ka
    expect(plan.extra.map((c) => c.id)).toEqual(["ke", "kc"]); // não sei antes de “não acontece”
  });

  it("diz em palavras onde o cliente pôs o cartão", () => {
    expect(answerLabel(undefined)).toBe("Sem posição");
    expect(answerLabel({ position: "acontece", rank: 2 })).toBe("Acontece · nº 2 no que mais pesa");
    expect(answerLabel({ position: "nao_acontece", rank: null })).toBe("Não acontece");
  });

  it("o relatório traz modelo comercial, dores sugeridas e só a contagem das indicações (sem nome)", () => {
    const cards = [{ id: "a", sort: 1, text: "Paciente errado", roles: "", sources: "", active: true }];
    const concepts = [{ id: "k", sort: 1, cardId: "a", title: "Paciente Seguro", forWhom: "", problem: "", howPoints: "", changes: "", names: [], active: true, offers: [] }];
    const iv = { id: "i1", heldOn: "2026-12-10", role: "Gerente de TI", orgType: "Hospital", orgSize: "", status: "concluida" as const, openNotes: "", quotes: "", followUp: "", conductor: "", createdAt: "", source: "entrevista" as const, surveyId: null, region: "" };
    const md = buildReport({
      segmentName: "Saúde", generatedOn: "10/12/2026", interviews: [iv], cards, concepts,
      cardStats: summarizeCards(["a"], [{ interviewId: "i1", cardId: "a", position: "acontece", rank: 1, comment: "" }], new Set(["i1"])),
      conceptStats: summarizeConcepts(["k"], [r({ makesSense: "sim", pricingModels: ["assinatura"], budgetSources: ["ti", "negocio"], dependsOn: "depende da cobrança", accelerator: "piloto" })], new Set(["i1"])),
      suggested: [{ text: "Falta de integração com o laboratório", who: "Gerente de TI, Hospital", where: "Acontece · nº 1 no que mais pesa" }],
      referrals: { pessoas: 2, grupos: 1 },
    });
    expect(md).toContain("- Melhor forma de contratar: Assinatura mensal 1");
    expect(md).toContain("- De onde sairia o orçamento: Orçamento de TI 1 · Da área ou da operação 1");
    expect(md).toContain("- Depende de: “depende da cobrança”");
    expect(md).toContain("- O que aceleraria o fechamento: “piloto”");
    expect(md).toContain("## Dores sugeridas pelos clientes (cartão em branco)");
    expect(md).toContain("- Falta de integração com o laboratório (Gerente de TI, Hospital; Acontece · nº 1 no que mais pesa)");
    expect(md).toContain("2 pessoas a ouvir e 1 grupo para a pesquisa por link");
  });
});
