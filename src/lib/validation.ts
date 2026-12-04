/**
 * Validação com clientes: regras puras (sem banco, sem tela), para testar sozinhas.
 * Etapa 1: revisão interna das dores · Etapa 2: cartões de dor com o cliente · Etapa 3: reação às combinações.
 */

/** Meta por segmento: entrevistas concluídas para ter validação mínima. */
export const GOAL = 5;
/** Quantos cartões o cliente destaca como "os que mais pesam". */
export const TOP = 3;

export const POSITIONS = ["acontece", "nao_acontece", "nao_sei"] as const;
export type Position = (typeof POSITIONS)[number];
export const POSITION_LABEL: Record<Position, string> = { acontece: "Acontece aqui", nao_acontece: "Não acontece", nao_sei: "Não sei" };
export const isPosition = (v: unknown): v is Position => typeof v === "string" && (POSITIONS as readonly string[]).includes(v);

export const MAKES_SENSE = ["sim", "em_parte", "nao"] as const;
export type MakesSense = (typeof MAKES_SENSE)[number];
export const MAKES_SENSE_LABEL: Record<MakesSense, string> = { sim: "Faz sentido", em_parte: "Em parte", nao: "Não faz sentido" };
export const isMakesSense = (v: unknown): v is MakesSense => typeof v === "string" && (MAKES_SENSE as readonly string[]).includes(v);

export const BUY_MODES = ["junto", "partes", "nao_sei"] as const;
export type BuyMode = (typeof BUY_MODES)[number];
export const BUY_MODE_LABEL: Record<BuyMode, string> = { junto: "Tudo junto", partes: "Em partes", nao_sei: "Não sei" };
export const isBuyMode = (v: unknown): v is BuyMode => typeof v === "string" && (BUY_MODES as readonly string[]).includes(v);

export const VERDICTS = ["faz_sentido", "tirar", "nao_sei"] as const;
export type Verdict = (typeof VERDICTS)[number];
export const VERDICT_LABEL: Record<Verdict, string> = { faz_sentido: "Faz sentido no pacote", tirar: "Tiraria do pacote", nao_sei: "Não sei" };
export const isVerdict = (v: unknown): v is Verdict => typeof v === "string" && (VERDICTS as readonly string[]).includes(v);

export const SAME_DECIDER = ["mesma", "diferentes", "nao_sei"] as const;
export type SameDecider = (typeof SAME_DECIDER)[number];
export const SAME_DECIDER_LABEL: Record<SameDecider, string> = { mesma: "A mesma pessoa decide tudo", diferentes: "Pessoas diferentes decidem", nao_sei: "Não sei" };
export const isSameDecider = (v: unknown): v is SameDecider => typeof v === "string" && (SAME_DECIDER as readonly string[]).includes(v);

/** Como o cliente preferiria contratar (pode apontar mais de uma forma). */
export const PRICING_MODELS = ["assinatura", "uso", "projeto", "resultado", "licenca", "outro"] as const;
export type PricingModel = (typeof PRICING_MODELS)[number];
export const PRICING_MODEL_LABEL: Record<PricingModel, string> = {
  assinatura: "Assinatura mensal", uso: "Por uso ou volume", projeto: "Projeto fechado", resultado: "Por resultado", licenca: "Licença e suporte", outro: "Outro",
};
export const isPricingModel = (v: unknown): v is PricingModel => typeof v === "string" && (PRICING_MODELS as readonly string[]).includes(v);

/** De onde sairia o dinheiro (pode apontar mais de uma origem). */
export const BUDGET_SOURCES = ["ti", "negocio", "investimento", "varias", "outro"] as const;
export type BudgetSource = (typeof BUDGET_SOURCES)[number];
export const BUDGET_SOURCE_LABEL: Record<BudgetSource, string> = {
  ti: "Orçamento de TI", negocio: "Da área ou da operação", investimento: "Investimento (projeto)", varias: "Várias áreas dividem", outro: "Outro",
};
export const isBudgetSource = (v: unknown): v is BudgetSource => typeof v === "string" && (BUDGET_SOURCES as readonly string[]).includes(v);

/** Só as opções conhecidas, sem repetir e na ordem da lista (entrada vinda da tela ou do banco). */
export function pickKnown<T extends string>(all: readonly T[], v: unknown): T[] {
  const set = new Set(Array.isArray(v) ? v : []);
  return all.filter((k) => set.has(k));
}

/** Indicações do fim da entrevista: pessoas a ouvir e grupos para a pesquisa por link. */
export const REFERRAL_KINDS = ["pessoa", "grupo"] as const;
export type ReferralKind = (typeof REFERRAL_KINDS)[number];
export const REFERRAL_KIND_LABEL: Record<ReferralKind, string> = { pessoa: "Pessoa", grupo: "Grupo" };
export const isReferralKind = (v: unknown): v is ReferralKind => typeof v === "string" && (REFERRAL_KINDS as readonly string[]).includes(v);
export const REFERRAL_STATUS = ["indicada", "contatada", "concluida", "descartada"] as const;
export type ReferralStatus = (typeof REFERRAL_STATUS)[number];
export const REFERRAL_STATUS_LABEL: Record<ReferralStatus, string> = { indicada: "Indicada", contatada: "Contatada", concluida: "Ouvida ou pesquisa enviada", descartada: "Descartada" };
export const isReferralStatus = (v: unknown): v is ReferralStatus => typeof v === "string" && (REFERRAL_STATUS as readonly string[]).includes(v);

export const OFFER_ROLES = ["entrada", "complemento"] as const;
export type OfferRole = (typeof OFFER_ROLES)[number];
export const OFFER_ROLE_LABEL: Record<OfferRole, string> = { entrada: "Porta de entrada", complemento: "Complemento" };
export const isOfferRole = (v: unknown): v is OfferRole => typeof v === "string" && (OFFER_ROLES as readonly string[]).includes(v);

export const REVIEW_STATUS = ["pendente", "confirmada", "ajustada", "descartada"] as const;
export type ReviewStatus = (typeof REVIEW_STATUS)[number];
export const REVIEW_LABEL: Record<ReviewStatus, string> = { pendente: "A revisar", confirmada: "Dor confirmada", ajustada: "Dor ajustada", descartada: "Descartada" };
export const isReviewStatus = (v: unknown): v is ReviewStatus => typeof v === "string" && (REVIEW_STATUS as readonly string[]).includes(v);

/** Texto limpo e limitado ao tamanho do banco. */
export const clip = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, max) : "");

/* ------------------------------------------------------------------ */
/* Painel de cartões                                                   */
/* ------------------------------------------------------------------ */

export type Column = "pending" | Position;
/** Os cartões em cada coluna, na ordem em que aparecem. Em "acontece" a ordem é a importância (o primeiro pesa mais). */
export type Board = Record<Column, string[]>;
export const COLUMNS: readonly Column[] = ["pending", "acontece", "nao_acontece", "nao_sei"];

export interface AnswerRow { cardId: string; position: Position; rank: number | null; comment: string }

export const emptyBoard = (): Board => ({ pending: [], acontece: [], nao_acontece: [], nao_sei: [] });

/** Monta o painel: o que já foi posicionado vai para a coluna certa (em "acontece", pela ordem salva); o resto fica por posicionar. */
export function buildBoard(cardIds: readonly string[], answers: readonly AnswerRow[]): Board {
  const board = emptyBoard();
  const byCard = new Map(answers.map((a) => [a.cardId, a]));
  const order = new Map(cardIds.map((id, i) => [id, i]));
  for (const id of cardIds) {
    const a = byCard.get(id);
    if (a) board[a.position].push(id);
    else board.pending.push(id);
  }
  board.acontece.sort((x, y) => (byCard.get(x)!.rank ?? Infinity) - (byCard.get(y)!.rank ?? Infinity) || order.get(x)! - order.get(y)!);
  return board;
}

/** Onde o cliente pôs um cartão, em palavras (para os resultados e o relatório). */
export const answerLabel = (a: Pick<AnswerRow, "position" | "rank"> | undefined): string =>
  !a ? "Sem posição" : a.position === "acontece" ? (a.rank ? `Acontece · nº ${a.rank} no que mais pesa` : "Acontece") : POSITION_LABEL[a.position];

export const columnOf = (board: Board, cardId: string): Column | null => COLUMNS.find((c) => board[c].includes(cardId)) ?? null;

/** Move um cartão para uma coluna, na posição `index` (ou no fim). Não altera o painel recebido. */
export function moveCard(board: Board, cardId: string, to: Column, index?: number): Board {
  if (!columnOf(board, cardId)) return board;
  const next: Board = { pending: [...board.pending], acontece: [...board.acontece], nao_acontece: [...board.nao_acontece], nao_sei: [...board.nao_sei] };
  for (const c of COLUMNS) next[c] = next[c].filter((id) => id !== cardId);
  const at = index === undefined ? next[to].length : Math.max(0, Math.min(index, next[to].length));
  next[to].splice(at, 0, cardId);
  return next;
}

/** Sobe (-1) ou desce (+1) um cartão dentro da própria coluna. */
export function shiftCard(board: Board, cardId: string, delta: -1 | 1): Board {
  const col = columnOf(board, cardId);
  if (!col) return board;
  const i = board[col].indexOf(cardId);
  const j = i + delta;
  if (j < 0 || j >= board[col].length) return board;
  return moveCard(board, cardId, col, j);
}

/** O que gravar: posição de cada cartão já posicionado e, em "acontece", a ordem de importância (1 = o que mais pesa). */
export function boardToAnswers(board: Board, comments: Readonly<Record<string, string>> = {}): AnswerRow[] {
  const out: AnswerRow[] = [];
  for (const p of POSITIONS) board[p].forEach((cardId, i) => out.push({ cardId, position: p, rank: p === "acontece" ? i + 1 : null, comment: comments[cardId] ?? "" }));
  return out;
}

/* ------------------------------------------------------------------ */
/* Combinações                                                         */
/* ------------------------------------------------------------------ */

function rng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Embaralha de forma estável: a mesma entrevista sempre vê os nomes na mesma ordem, e cada entrevista vê uma ordem. */
export function seededOrder<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  const rand = rng(seed);
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** Combinações ligadas aos cartões que mais pesaram para o cliente vêm primeiro e ficam marcadas como sugeridas. */
export function orderConcepts<T extends { id: string; cardId: string | null; sort: number }>(concepts: readonly T[], board: Board): (T & { suggested: boolean })[] {
  const rank = (c: T) => { const i = c.cardId ? board.acontece.indexOf(c.cardId) : -1; return i < 0 ? Infinity : i + 1; };
  return concepts
    .map((c) => ({ ...c, suggested: rank(c) <= TOP }))
    .sort((a, b) => rank(a) - rank(b) || a.sort - b.sort);
}

/** Quantas combinações entram no roteiro de uma conversa; as demais ficam como opcionais para sobrar tempo. */
export const CONVERSATION_COMBOS = 5;
/** Reações mínimas por combinação para a cobertura ser considerada boa (depois disso o roteiro não a puxa mais). */
export const COVERAGE_TARGET = 3;

/**
 * Roteiro enxuto da etapa 3. Entram, nesta ordem: as combinações das dores que mais pesam para o cliente (as sugeridas),
 * depois as das outras dores que ele disse que acontecem, as menos testadas até agora primeiro, e por fim as das dores
 * que ele não conhece ou não posicionou. Combinações de dores que ele disse que NÃO acontecem só entram como opcionais.
 * O que já tem reação nesta entrevista fica sempre no roteiro, para nunca esconder trabalho feito.
 * Não há sorteio: o que decide é o que pesa para quem responde e o que ainda falta de cobertura.
 * `top` é quantas dores o cliente destacou como as que mais pesam (na pesquisa ele pode destacar menos que TOP).
 */
export function planConversationConcepts<T extends { id: string; cardId: string | null; sort: number }>(
  concepts: readonly T[], board: Board, coverage: Readonly<Record<string, number>>, pinned: ReadonlySet<string> = new Set(), size = CONVERSATION_COMBOS, top = TOP,
): { main: (T & { suggested: boolean })[]; extra: (T & { suggested: boolean })[] } {
  const rank = (c: T) => { const i = c.cardId ? board.acontece.indexOf(c.cardId) : -1; return i < 0 ? Infinity : i; };
  const said = (c: T) => (c.cardId && board.nao_acontece.includes(c.cardId) ? "nao" : "ok");
  const seen = (c: T) => coverage[c.id] ?? 0;
  const tier = (c: T) => (rank(c) < top ? 0 : rank(c) !== Infinity ? 1 : said(c) === "nao" ? 3 : 2);
  const full = concepts
    .map((c) => ({ ...c, suggested: tier(c) === 0 }))
    .sort((a, b) => tier(a) - tier(b) || (tier(a) === 0 ? rank(a) - rank(b) : seen(a) - seen(b) || rank(a) - rank(b)) || a.sort - b.sort);
  const base = new Set(full.slice(0, size).map((c) => c.id));
  const keep = (c: { id: string }) => base.has(c.id) || pinned.has(c.id);
  return { main: full.filter(keep), extra: full.filter((c) => !keep(c)) };
}

/** O detalhe por oferta só abre quando o cliente achou a combinação boa (faz sentido ou em parte), ou quando já há anotação nele. */
export const offerDetailOpen = (makesSense: MakesSense | null, hasOfferWork: boolean): boolean => hasOfferWork || makesSense === "sim" || makesSense === "em_parte";

/* ------------------------------------------------------------------ */
/* Resultados                                                          */
/* ------------------------------------------------------------------ */

export interface Progress { done: number; goal: number; remaining: number; reached: boolean }
export const progressOf = (concluded: number, goal = GOAL): Progress => ({ done: concluded, goal, remaining: Math.max(0, goal - concluded), reached: concluded >= goal });

export interface CardStat { cardId: string; answered: number; acontece: number; naoAcontece: number; naoSei: number; top: number; meanRank: number | null; comments: string[] }

/** Por cartão: quantos clientes disseram o quê, quantos o puseram entre os que mais pesam e a posição média. */
export function summarizeCards(cardIds: readonly string[], answers: readonly (AnswerRow & { interviewId: string })[], interviewIds: ReadonlySet<string>): CardStat[] {
  return cardIds.map((cardId) => {
    const mine = answers.filter((a) => a.cardId === cardId && interviewIds.has(a.interviewId));
    const ranks = mine.filter((a) => a.rank !== null).map((a) => a.rank as number);
    return {
      cardId, answered: mine.length,
      acontece: mine.filter((a) => a.position === "acontece").length,
      naoAcontece: mine.filter((a) => a.position === "nao_acontece").length,
      naoSei: mine.filter((a) => a.position === "nao_sei").length,
      top: ranks.filter((r) => r <= TOP).length,
      meanRank: ranks.length ? ranks.reduce((s, r) => s + r, 0) / ranks.length : null,
      comments: mine.map((a) => a.comment.trim()).filter(Boolean),
    };
  });
}

export interface OfferReactionRow { interviewId: string; conceptId: string; offerId: string; verdict: Verdict | null; decider: string; note: string }
export interface ReactionRow {
  interviewId: string; conceptId: string; makesSense: MakesSense | null; buyMode: BuyMode | null; sameDecider: SameDecider | null; buyer: string; barrier: string; missing: string; preferredName: string; ownName: string;
  pricingModels: PricingModel[]; budgetSources: BudgetSource[]; dependsOn: string; accelerator: string;
}
export interface ConceptStat {
  conceptId: string; reactions: number;
  sense: Record<MakesSense, number>; buy: Record<BuyMode, number>; same: Record<SameDecider, number>;
  /** por oferta da combinação: o que os clientes disseram sobre mantê-la no pacote e quem decide a compra dela */
  offers: Record<string, OfferStat>;
  nameVotes: Record<string, number>; ownNames: string[]; buyers: string[]; barriers: string[]; missing: string[];
  /** modelo comercial: quantos citaram cada forma de contratar e cada origem do orçamento, e o que disseram do "depende" e do que aceleraria */
  pricing: Record<PricingModel, number>; budget: Record<BudgetSource, number>; dependsOn: string[]; accelerators: string[];
}

export interface OfferStat { fazSentido: number; tirar: number; naoSei: number; deciders: string[]; notes: string[] }

export function summarizeConcepts(conceptIds: readonly string[], reactions: readonly ReactionRow[], interviewIds: ReadonlySet<string>, offerReactions: readonly OfferReactionRow[] = []): ConceptStat[] {
  const filled = (v: string) => v.trim();
  return conceptIds.map((conceptId) => {
    const mine = reactions.filter((r) => r.conceptId === conceptId && interviewIds.has(r.interviewId));
    const nameVotes: Record<string, number> = {};
    for (const r of mine) if (filled(r.preferredName)) nameVotes[r.preferredName] = (nameVotes[r.preferredName] ?? 0) + 1;
    const offers: Record<string, OfferStat> = {};
    for (const o of offerReactions) {
      if (o.conceptId !== conceptId || !interviewIds.has(o.interviewId)) continue;
      const st = (offers[o.offerId] ??= { fazSentido: 0, tirar: 0, naoSei: 0, deciders: [], notes: [] });
      if (o.verdict === "faz_sentido") st.fazSentido++;
      else if (o.verdict === "tirar") st.tirar++;
      else if (o.verdict === "nao_sei") st.naoSei++;
      if (filled(o.decider)) st.deciders.push(filled(o.decider));
      if (filled(o.note)) st.notes.push(filled(o.note));
    }
    return {
      conceptId, reactions: mine.length,
      sense: { sim: mine.filter((r) => r.makesSense === "sim").length, em_parte: mine.filter((r) => r.makesSense === "em_parte").length, nao: mine.filter((r) => r.makesSense === "nao").length },
      buy: { junto: mine.filter((r) => r.buyMode === "junto").length, partes: mine.filter((r) => r.buyMode === "partes").length, nao_sei: mine.filter((r) => r.buyMode === "nao_sei").length },
      same: { mesma: mine.filter((r) => r.sameDecider === "mesma").length, diferentes: mine.filter((r) => r.sameDecider === "diferentes").length, nao_sei: mine.filter((r) => r.sameDecider === "nao_sei").length },
      offers,
      nameVotes,
      ownNames: mine.map((r) => filled(r.ownName)).filter(Boolean),
      buyers: mine.map((r) => filled(r.buyer)).filter(Boolean),
      barriers: mine.map((r) => filled(r.barrier)).filter(Boolean),
      missing: mine.map((r) => filled(r.missing)).filter(Boolean),
      pricing: Object.fromEntries(PRICING_MODELS.map((k) => [k, mine.filter((r) => r.pricingModels.includes(k)).length])) as Record<PricingModel, number>,
      budget: Object.fromEntries(BUDGET_SOURCES.map((k) => [k, mine.filter((r) => r.budgetSources.includes(k)).length])) as Record<BudgetSource, number>,
      dependsOn: mine.map((r) => filled(r.dependsOn)).filter(Boolean),
      accelerators: mine.map((r) => filled(r.accelerator)).filter(Boolean),
    };
  });
}

/** Linhas não vazias de um texto. */
export const splitLines = (text: string): string[] => text.split("\n").map((l) => l.trim()).filter(Boolean);

/** Frases literais: uma por linha, sem as aspas que o condutor colocou (quem mostra a frase é que põe as aspas). */
export const quoteLines = (text: string): string[] => splitLines(text).map((l) => l.replace(/^["“”'‘’]+|["“”'‘’]+$/g, "").trim()).filter(Boolean);

/* ------------------------------------------------------------------ */
/* Etapa 1: revisão das dores                                          */
/* ------------------------------------------------------------------ */

/** Faixa da dor no pitch (critério "Dor e alvo" da nota): C = nível 1, dores genéricas. */
export type PainBand = "A" | "B" | "C" | "sem";
export function painBand(level: number | null | undefined): PainBand {
  if (level === 3) return "A";
  if (level === 2) return "B";
  if (level === 1) return "C";
  return "sem"; // sem pitch, sem nota ou dor não preenchida (0)
}
export const PAIN_BAND_LABEL: Record<PainBand, string> = { A: "Faixa A", B: "Faixa B", C: "Faixa C", sem: "Sem nota" };

/* ------------------------------------------------------------------ */
/* Pesquisa por link (autopreenchida, sem condutor)                    */
/* ------------------------------------------------------------------ */

export const SOURCES = ["entrevista", "pesquisa"] as const;
export type Source = (typeof SOURCES)[number];
export const SOURCE_LABEL: Record<Source, string> = { entrevista: "Entrevistas", pesquisa: "Pesquisa" };

export const SURVEY_STATUS = ["aberta", "encerrada"] as const;
export type SurveyStatus = (typeof SURVEY_STATUS)[number];
export const SURVEY_STATUS_LABEL: Record<SurveyStatus, string> = { aberta: "Aberta", encerrada: "Encerrada" };

/** Limite de respostas por campanha: o link é público, então há um teto contra abuso. */
export const SURVEY_MAX_RESPONSES = 1500;

/** Estados do Brasil, para a pergunta opcional de região. */
export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"] as const;
export const isUf = (v: unknown): v is (typeof UFS)[number] => typeof v === "string" && (UFS as readonly string[]).includes(v);

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const DEFAULT_ORG_TYPES: Record<string, string[]> = {
  saude: ["Hospital", "Clínica ou consultório", "Laboratório ou diagnóstico", "Operadora de saúde", "Provedor de serviços ou tecnologia em saúde", "Outro"],
  industria: ["Indústria de alimentos e bebidas", "Indústria metal-mecânica", "Indústria química, plástico ou papel", "Indústria de bens de consumo", "Distribuidor ou canal da indústria", "Outro"],
  varejo: ["Rede de lojas físicas", "Supermercado ou alimentar", "E-commerce ou omnicanal", "Atacado ou distribuição", "Outro"],
  governo: ["Prefeitura ou câmara municipal", "Governo estadual", "Órgão federal", "Autarquia, fundação ou empresa pública", "Judiciário, legislativo ou Ministério Público", "Outro"],
};
const DEFAULT_SIZES = ["Até 50 colaboradores", "De 51 a 200", "De 201 a 1.000", "Mais de 1.000"];

/** Tipos de instituição e faixas de porte sugeridos para a campanha de um segmento (o líder edita antes de publicar). */
export function defaultSurveyOptions(segmentName: string): { orgTypes: string; orgSizes: string } {
  const key = Object.keys(DEFAULT_ORG_TYPES).find((k) => norm(segmentName).startsWith(k)) ?? "";
  const types = DEFAULT_ORG_TYPES[key] ?? ["Empresa privada", "Órgão público", "Outro"];
  const sizes = key === "governo" ? ["Até 100 servidores", "De 101 a 500", "De 501 a 2.000", "Mais de 2.000"] : DEFAULT_SIZES;
  return { orgTypes: types.join("\n"), orgSizes: sizes.join("\n") };
}

/** Opções (uma por linha), sem repetição e no máximo `max`. */
export const optionLines = (text: string, max = 12): string[] => [...new Set(splitLines(text).map((l) => l.slice(0, 80)))].slice(0, max);

/** Endereço público da campanha. */
export const surveyPath = (token: string) => `/pesquisa/${token}`;

/**
 * Painel de uma resposta da pesquisa. Quem responde posiciona cada cartão e escolhe, entre os que acontecem,
 * até TOP dos que mais pesam (na ordem em que toca). Só esses recebem posição de importância: os demais "acontece" ficam sem ordem.
 */
export function surveyAnswers(positions: Readonly<Record<string, Position>>, picks: readonly string[], comments: Readonly<Record<string, string>> = {}): AnswerRow[] {
  const ranked = picks.filter((id, i) => positions[id] === "acontece" && picks.indexOf(id) === i).slice(0, TOP);
  return Object.entries(positions).map(([cardId, position]) => ({ cardId, position, rank: position === "acontece" && ranked.includes(cardId) ? ranked.indexOf(cardId) + 1 : null, comment: comments[cardId] ?? "" }));
}

/** Devolve posições, escolhas (por importância) e comentários a partir do que está gravado. */
export function surveyStateFrom(answers: readonly AnswerRow[]): { positions: Record<string, Position>; picks: string[]; comments: Record<string, string> } {
  return {
    positions: Object.fromEntries(answers.map((a) => [a.cardId, a.position])),
    picks: answers.filter((a) => a.rank !== null).sort((a, b) => (a.rank as number) - (b.rank as number)).map((a) => a.cardId),
    comments: Object.fromEntries(answers.filter((a) => a.comment.trim()).map((a) => [a.cardId, a.comment])),
  };
}

/**
 * Ordem das combinações na pesquisa: todas aparecem, as ligadas às dores que mais pesam para quem responde vêm primeiro
 * (marcadas como sugeridas), depois as ligadas às demais dores que acontecem, e o resto em ordem embaralhada por resposta,
 * para a cauda da lista não ser sempre a mesma e cada combinação ser vista por gente diferente.
 */
export function orderConceptsForSurvey<T extends { id: string; cardId: string | null; sort: number }>(
  concepts: readonly T[], positions: Readonly<Record<string, Position>>, picks: readonly string[], seed: string,
): (T & { suggested: boolean })[] {
  const pickRank = (c: T) => (c.cardId ? picks.indexOf(c.cardId) : -1);
  const happens = (c: T) => !!c.cardId && positions[c.cardId] === "acontece";
  const tier = (c: T) => (pickRank(c) >= 0 ? 0 : happens(c) ? 1 : 2);
  const shuffled = seededOrder([...concepts].sort((a, b) => a.sort - b.sort), seed);
  const at = new Map(shuffled.map((c, i) => [c.id, i]));
  return [...concepts]
    .map((c) => ({ ...c, suggested: tier(c) === 0 }))
    .sort((a, b) => tier(a) - tier(b) || (tier(a) === 0 ? pickRank(a) - pickRank(b) || a.sort - b.sort : at.get(a.id)! - at.get(b.id)!));
}

/**
 * A pesquisa monta o mesmo roteiro enxuto da entrevista: o painel de quem responde é "acontece" (os que mais pesam primeiro,
 * depois os demais na ordem dos cartões), "não acontece" e "não sei"; o que ainda não foi respondido fica de fora.
 */
export function surveyBoardFrom(cardIds: readonly string[], positions: Readonly<Record<string, Position>>, picks: readonly string[]): Board {
  const board = emptyBoard();
  const happens = cardIds.filter((id) => positions[id] === "acontece");
  const ranked = picks.filter((id, i) => positions[id] === "acontece" && picks.indexOf(id) === i);
  board.acontece = [...ranked, ...happens.filter((id) => !ranked.includes(id))];
  board.nao_acontece = cardIds.filter((id) => positions[id] === "nao_acontece");
  board.nao_sei = cardIds.filter((id) => positions[id] === "nao_sei");
  board.pending = cardIds.filter((id) => !positions[id]);
  return board;
}

export interface ProfileGroup { key: string; interviewIds: string[]; cards: CardStat[] }

/** Agrupa respostas por um campo do perfil (tipo de instituição, porte, região) e resume os cartões de cada grupo. */
export function groupByProfile(
  interviews: readonly { id: string; orgType: string; orgSize: string; region: string }[], field: "orgType" | "orgSize" | "region",
  cardIds: readonly string[], answers: readonly (AnswerRow & { interviewId: string })[],
): ProfileGroup[] {
  const groups = new Map<string, string[]>();
  for (const i of interviews) {
    const key = i[field].trim() || "Não informado";
    groups.set(key, [...(groups.get(key) ?? []), i.id]);
  }
  return [...groups]
    .map(([key, ids]) => ({ key, interviewIds: ids, cards: summarizeCards(cardIds, answers, new Set(ids)) }))
    .sort((a, b) => b.interviewIds.length - a.interviewIds.length || a.key.localeCompare(b.key, "pt-BR"));
}

/** Os cartões que mais pesaram em um grupo (até `limit`), do mais ao menos citado. */
export function topCards(stats: readonly CardStat[], limit = TOP): CardStat[] {
  return [...stats].filter((s) => s.top > 0 || s.acontece > 0)
    .sort((a, b) => b.top - a.top || b.acontece - a.acontece || (a.meanRank ?? 99) - (b.meanRank ?? 99)).slice(0, limit);
}
