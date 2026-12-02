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
export interface ReactionRow { interviewId: string; conceptId: string; makesSense: MakesSense | null; buyMode: BuyMode | null; sameDecider: SameDecider | null; buyer: string; barrier: string; missing: string; preferredName: string; ownName: string }
export interface ConceptStat {
  conceptId: string; reactions: number;
  sense: Record<MakesSense, number>; buy: Record<BuyMode, number>; same: Record<SameDecider, number>;
  /** por oferta da combinação: o que os clientes disseram sobre mantê-la no pacote e quem decide a compra dela */
  offers: Record<string, OfferStat>;
  nameVotes: Record<string, number>; ownNames: string[]; buyers: string[]; barriers: string[]; missing: string[];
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
