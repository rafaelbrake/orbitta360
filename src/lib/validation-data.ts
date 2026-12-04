import type { SupabaseClient } from "@supabase/supabase-js";
import { effectivePitch, type PitchData } from "@/lib/book";
import {
  BUDGET_SOURCES, PRICING_MODELS, painBand, pickKnown, type Source, type SurveyStatus, type AnswerRow, type BuyMode, type MakesSense, type OfferReactionRow, type OfferRole, type PainBand, type Position, type ReactionRow,
  type ReferralKind, type ReferralStatus, type ReviewStatus, type SameDecider, type Verdict,
} from "@/lib/validation";

export interface CardRow { id: string; sort: number; text: string; roles: string; sources: string; active: boolean }
/** Oferta que compõe uma combinação. `description` é a da própria oferta, usada quando não há texto próprio para o cliente. */
export interface ConceptOffer { offerId: string; name: string; buCode: string; role: OfferRole; label: string; blurb: string; description: string; active: boolean; sort: number }
export interface ConceptRow { id: string; sort: number; cardId: string | null; title: string; forWhom: string; problem: string; howPoints: string; changes: string; names: string[]; active: boolean; offers: ConceptOffer[] }
/** Oferta em Foco ou Apoio no segmento, para escolher na combinação. */
export interface SegmentOffer { id: string; name: string; buCode: string; level: "foco" | "apoio" }
export interface InterviewRow {
  id: string; heldOn: string; role: string; orgType: string; orgSize: string; status: "em_andamento" | "concluida";
  openNotes: string; quotes: string; followUp: string; conductor: string; createdAt: string;
  /** de onde veio: entrevista guiada ou pesquisa por link (com a campanha e o estado informado) */
  source: Source; surveyId: string | null; region: string;
}
export interface ReviewRow {
  offerId: string; name: string; code: string | null; buCode: string; level: "foco" | "apoio";
  band: PainBand; reason: string; current: string; draft: string; status: ReviewStatus; finalText: string; note: string;
}

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");

const toCard = (r: Row): CardRow => ({ id: r.id as string, sort: Number(r.sort), text: str(r.text), roles: str(r.roles), sources: str(r.sources), active: r.active !== false });

/** Cartões do segmento. Os que o cliente acrescentou numa entrevista (cartão em branco) ficam de fora até o líder promovê-los. */
export async function loadCards(supabase: SupabaseClient, segmentId: string): Promise<CardRow[]> {
  const { data } = await supabase.from("validation_cards").select("id,sort,text,roles,sources,active").eq("segment_id", segmentId).is("interview_id", null).order("sort").order("created_at");
  return ((data ?? []) as Row[]).map(toCard);
}

/** Cartões que o cliente acrescentou nesta entrevista (cartão em branco). */
export async function loadInterviewCards(supabase: SupabaseClient, interviewId: string): Promise<CardRow[]> {
  const { data } = await supabase.from("validation_cards").select("id,sort,text,roles,sources,active").eq("interview_id", interviewId).order("created_at");
  return ((data ?? []) as Row[]).map(toCard);
}

/** Dor sugerida por um cliente, à espera de o líder promover ou descartar. */
export interface SuggestedCard { id: string; text: string; interviewId: string; dismissed: boolean; createdAt: string }

export async function loadSuggestedCards(supabase: SupabaseClient, segmentId: string): Promise<SuggestedCard[]> {
  const { data } = await supabase.from("validation_cards").select("id,text,interview_id,dismissed,created_at").eq("segment_id", segmentId).not("interview_id", "is", null).order("created_at");
  return ((data ?? []) as Row[]).map((r) => ({ id: r.id as string, text: str(r.text), interviewId: r.interview_id as string, dismissed: r.dismissed === true, createdAt: str(r.created_at) }));
}

export async function loadConcepts(supabase: SupabaseClient, segmentId: string, buCodeById: ReadonlyMap<string, string>): Promise<ConceptRow[]> {
  const [cR, oR] = await Promise.all([
    supabase.from("validation_concepts").select("id,sort,card_id,title,for_whom,problem,how_points,changes,names,active").eq("segment_id", segmentId).order("sort").order("created_at"),
    supabase.from("validation_concept_offers").select("concept_id,offer_id,role,label,blurb,sort,active").eq("segment_id", segmentId).order("sort"),
  ]);
  const links = (oR.data ?? []) as Row[];
  const ids = [...new Set(links.map((l) => l.offer_id as string))];
  const { data: offerRows } = ids.length ? await supabase.from("offers").select("id,name,description,bu_id").in("id", ids) : { data: [] };
  const offer = new Map(((offerRows ?? []) as Row[]).map((o) => [o.id as string, o]));
  return ((cR.data ?? []) as Row[]).map((r) => ({
    id: r.id as string, sort: Number(r.sort), cardId: (r.card_id as string | null) ?? null, title: str(r.title), forWhom: str(r.for_whom), problem: str(r.problem),
    howPoints: str(r.how_points), changes: str(r.changes), names: Array.isArray(r.names) ? (r.names as string[]) : [], active: r.active !== false,
    offers: links.filter((l) => l.concept_id === r.id && offer.has(l.offer_id as string)).map((l): ConceptOffer => {
      const o = offer.get(l.offer_id as string)!;
      return { offerId: l.offer_id as string, name: str(o.name), buCode: buCodeById.get(o.bu_id as string) ?? "—", role: l.role === "entrada" ? "entrada" : "complemento", label: str(l.label), blurb: str(l.blurb), description: str(o.description), active: l.active !== false, sort: Number(l.sort) };
    }),
  }));
}

/** Ofertas em Foco ou Apoio no segmento (as que podem entrar numa combinação). */
export async function loadSegmentOffers(supabase: SupabaseClient, segmentId: string, buCodeById: ReadonlyMap<string, string>): Promise<SegmentOffer[]> {
  const prio = await supabase.from("segment_priorities").select("offer_id,level").eq("segment_id", segmentId).in("level", ["foco", "apoio"]);
  const level = new Map(((prio.data ?? []) as Row[]).map((r) => [r.offer_id as string, r.level as "foco" | "apoio"]));
  if (!level.size) return [];
  const { data } = await supabase.from("offers").select("id,name,bu_id").in("id", [...level.keys()]);
  return ((data ?? []) as Row[]).map((o) => ({ id: o.id as string, name: str(o.name), buCode: buCodeById.get(o.bu_id as string) ?? "—", level: level.get(o.id as string)! }))
    .sort((a, b) => a.buCode.localeCompare(b.buCode) || a.name.localeCompare(b.name, "pt-BR"));
}

const INTERVIEW_COLS = "id,held_on,role,org_type,org_size,status,open_notes,quotes,follow_up,conductor,created_at,source,survey_id,region";
const toInterview = (r: Row): InterviewRow => ({
  id: r.id as string, heldOn: str(r.held_on), role: str(r.role), orgType: str(r.org_type), orgSize: str(r.org_size),
  status: r.status === "concluida" ? "concluida" : "em_andamento", openNotes: str(r.open_notes), quotes: str(r.quotes), followUp: str(r.follow_up),
  conductor: str(r.conductor), createdAt: str(r.created_at),
  source: r.source === "pesquisa" ? "pesquisa" : "entrevista", surveyId: (r.survey_id as string | null) ?? null, region: str(r.region),
});

export async function loadInterviews(supabase: SupabaseClient, segmentId: string): Promise<InterviewRow[]> {
  const { data } = await supabase.from("validation_interviews").select(INTERVIEW_COLS).eq("segment_id", segmentId).order("held_on", { ascending: false }).order("created_at", { ascending: false });
  return ((data ?? []) as Row[]).map(toInterview);
}

export async function loadInterview(supabase: SupabaseClient, segmentId: string, interviewId: string): Promise<InterviewRow | null> {
  const { data } = await supabase.from("validation_interviews").select(INTERVIEW_COLS).eq("id", interviewId).eq("segment_id", segmentId).maybeSingle();
  return data ? toInterview(data as Row) : null;
}

/** Respostas e reações de várias entrevistas de uma vez (para os resultados) ou de uma só (para a tela da entrevista). */
export async function loadAnswers(supabase: SupabaseClient, interviewIds: string[]): Promise<(AnswerRow & { interviewId: string })[]> {
  if (!interviewIds.length) return [];
  const { data } = await supabase.from("validation_answers").select("interview_id,card_id,position,rank,comment").in("interview_id", interviewIds);
  return ((data ?? []) as Row[]).map((r) => ({ interviewId: r.interview_id as string, cardId: r.card_id as string, position: r.position as Position, rank: r.rank === null ? null : Number(r.rank), comment: str(r.comment) }));
}

export async function loadReactions(supabase: SupabaseClient, interviewIds: string[]): Promise<ReactionRow[]> {
  if (!interviewIds.length) return [];
  const { data } = await supabase.from("validation_reactions").select("interview_id,concept_id,makes_sense,buy_mode,same_decider,buyer,barrier,missing,preferred_name,own_name,pricing_models,budget_sources,depends_on,accelerator").in("interview_id", interviewIds);
  return ((data ?? []) as Row[]).map((r) => ({
    interviewId: r.interview_id as string, conceptId: r.concept_id as string, makesSense: (r.makes_sense as MakesSense | null) ?? null, buyMode: (r.buy_mode as BuyMode | null) ?? null, sameDecider: (r.same_decider as SameDecider | null) ?? null,
    buyer: str(r.buyer), barrier: str(r.barrier), missing: str(r.missing), preferredName: str(r.preferred_name), ownName: str(r.own_name),
    pricingModels: pickKnown(PRICING_MODELS, r.pricing_models), budgetSources: pickKnown(BUDGET_SOURCES, r.budget_sources), dependsOn: str(r.depends_on), accelerator: str(r.accelerator),
  }));
}

export async function loadOfferReactions(supabase: SupabaseClient, interviewIds: string[]): Promise<OfferReactionRow[]> {
  if (!interviewIds.length) return [];
  const { data } = await supabase.from("validation_offer_reactions").select("interview_id,concept_id,offer_id,verdict,decider,note").in("interview_id", interviewIds);
  return ((data ?? []) as Row[]).map((r) => ({ interviewId: r.interview_id as string, conceptId: r.concept_id as string, offerId: r.offer_id as string, verdict: (r.verdict as Verdict | null) ?? null, decider: str(r.decider), note: str(r.note) }));
}

/**
 * Etapa 1: as ofertas em Foco ou Apoio no segmento, com a faixa da dor (nota do pitch), o texto atual,
 * a hipótese carregada e a revisão do líder. Mais fracas primeiro.
 */
export async function loadReviewRows(supabase: SupabaseClient, segmentId: string, buCodeById: ReadonlyMap<string, string>): Promise<ReviewRow[]> {
  const prio = await supabase.from("segment_priorities").select("offer_id,level").eq("segment_id", segmentId).in("level", ["foco", "apoio"]);
  const level = new Map(((prio.data ?? []) as Row[]).map((r) => [r.offer_id as string, r.level as "foco" | "apoio"]));
  const ids = [...level.keys()];
  if (!ids.length) return [];
  const [offersR, scoresR, headR, leaderR, reviewsR] = await Promise.all([
    supabase.from("offers").select("id,name,code,bu_id").in("id", ids),
    supabase.from("pitch_scores").select("offer_id,levels,reasons").eq("segment_id", segmentId).in("offer_id", ids),
    supabase.from("pitches").select("*").eq("segment_id", segmentId).in("offer_id", ids),
    supabase.from("segment_pitches").select("*").eq("segment_id", segmentId).in("offer_id", ids),
    supabase.from("validation_reviews").select("offer_id,draft,status,final_text,note").eq("segment_id", segmentId),
  ]);
  const score = new Map(((scoresR.data ?? []) as Row[]).map((r) => [r.offer_id as string, r]));
  const head = new Map(((headR.data ?? []) as Row[]).map((r) => [r.offer_id as string, r as unknown as PitchData]));
  const leader = new Map(((leaderR.data ?? []) as Row[]).map((r) => [r.offer_id as string, r as unknown as PitchData]));
  const review = new Map(((reviewsR.data ?? []) as Row[]).map((r) => [r.offer_id as string, r]));
  const order: Record<PainBand, number> = { C: 0, sem: 1, B: 2, A: 3 };

  return ((offersR.data ?? []) as Row[]).map((o): ReviewRow => {
    const id = o.id as string;
    const s = score.get(id);
    const dor = (s?.levels as Record<string, unknown> | undefined)?.dor;
    const rv = review.get(id);
    return {
      offerId: id, name: str(o.name), code: (o.code as string | null) ?? null, buCode: buCodeById.get(o.bu_id as string) ?? "—", level: level.get(id)!,
      band: painBand(typeof dor === "number" ? dor : null),
      reason: str((s?.reasons as Record<string, unknown> | undefined)?.dor),
      current: str(effectivePitch(head.get(id), leader.get(id)).pitch?.dores).trim(),
      draft: str(rv?.draft), status: (rv?.status as ReviewStatus | undefined) ?? "pendente", finalText: str(rv?.final_text), note: str(rv?.note),
    };
  }).sort((a, b) => order[a.band] - order[b.band] || (a.level === b.level ? 0 : a.level === "foco" ? -1 : 1) || a.name.localeCompare(b.name, "pt-BR"));
}

/** Linha das listas de cadastro (todas as combinações ou cartões que o usuário enxerga; o banco já limita por segmento). */
export interface ConceptListRow { id: string; segmentId: string; sort: number; title: string; forWhom: string; active: boolean; offers: number; usedIn: number }
export interface CardListRow { id: string; segmentId: string; sort: number; text: string; roles: string; active: boolean; usedIn: number }

const countBy = (pairs: Row[], key: string) => {
  const m = new Map<string, Set<string>>();
  for (const r of pairs) { const k = r[key] as string; if (!m.has(k)) m.set(k, new Set()); m.get(k)!.add(r.interview_id as string); }
  return new Map([...m].map(([k, v]) => [k, v.size]));
};

export async function loadConceptList(supabase: SupabaseClient): Promise<ConceptListRow[]> {
  const [cR, oR, rR, orR] = await Promise.all([
    supabase.from("validation_concepts").select("id,segment_id,sort,title,for_whom,active").order("sort").order("created_at"),
    supabase.from("validation_concept_offers").select("concept_id").eq("active", true),
    supabase.from("validation_reactions").select("concept_id,interview_id"),
    supabase.from("validation_offer_reactions").select("concept_id,interview_id"),
  ]);
  const offerCount = new Map<string, number>();
  for (const l of (oR.data ?? []) as Row[]) offerCount.set(l.concept_id as string, (offerCount.get(l.concept_id as string) ?? 0) + 1);
  const used = countBy([...((rR.data ?? []) as Row[]), ...((orR.data ?? []) as Row[])], "concept_id");
  return ((cR.data ?? []) as Row[]).map((r) => ({ id: r.id as string, segmentId: r.segment_id as string, sort: Number(r.sort), title: str(r.title), forWhom: str(r.for_whom), active: r.active !== false, offers: offerCount.get(r.id as string) ?? 0, usedIn: used.get(r.id as string) ?? 0 }));
}

export async function loadCardList(supabase: SupabaseClient): Promise<CardListRow[]> {
  const [cR, aR] = await Promise.all([
    supabase.from("validation_cards").select("id,segment_id,sort,text,roles,active").is("interview_id", null).order("sort").order("created_at"),
    supabase.from("validation_answers").select("card_id,interview_id"),
  ]);
  const used = countBy((aR.data ?? []) as Row[], "card_id");
  return ((cR.data ?? []) as Row[]).map((r) => ({ id: r.id as string, segmentId: r.segment_id as string, sort: Number(r.sort), text: str(r.text), roles: str(r.roles), active: r.active !== false, usedIn: used.get(r.id as string) ?? 0 }));
}

/** Em quantas entrevistas um cartão ou uma combinação já foi usado (decide se pode ser excluído ou só desativado). */
export async function loadItemUsage(supabase: SupabaseClient, kind: "card" | "concept", id: string): Promise<number> {
  if (kind === "card") {
    const { data } = await supabase.from("validation_answers").select("interview_id").eq("card_id", id);
    return new Set(((data ?? []) as Row[]).map((r) => r.interview_id as string)).size;
  }
  const [a, b] = await Promise.all([supabase.from("validation_reactions").select("interview_id").eq("concept_id", id), supabase.from("validation_offer_reactions").select("interview_id").eq("concept_id", id)]);
  return new Set([...((a.data ?? []) as Row[]), ...((b.data ?? []) as Row[])].map((r) => r.interview_id as string)).size;
}

/** Campanha da pesquisa por link. */
export interface SurveyRow {
  id: string; token: string; label: string; intro: string; orgTypes: string; orgSizes: string; askRegion: boolean; status: SurveyStatus; createdAt: string;
}
export interface SurveyContactRow { id: string; surveyId: string; contact: string; wantsResult: boolean; wantsTalk: boolean; createdAt: string }

export async function loadSurveys(supabase: SupabaseClient, segmentId: string): Promise<SurveyRow[]> {
  const { data } = await supabase.from("validation_surveys").select("id,token,label,intro,org_types,org_sizes,ask_region,status,created_at").eq("segment_id", segmentId).order("created_at", { ascending: false });
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id as string, token: str(r.token), label: str(r.label), intro: str(r.intro), orgTypes: str(r.org_types), orgSizes: str(r.org_sizes),
    askRegion: r.ask_region !== false, status: r.status === "encerrada" ? "encerrada" : "aberta", createdAt: str(r.created_at),
  }));
}

export async function loadSurveyContacts(supabase: SupabaseClient, segmentId: string): Promise<SurveyContactRow[]> {
  const { data } = await supabase.from("validation_survey_contacts").select("id,survey_id,contact,wants_result,wants_talk,created_at").eq("segment_id", segmentId).order("created_at", { ascending: false });
  return ((data ?? []) as Row[]).map((r) => ({ id: r.id as string, surveyId: r.survey_id as string, contact: str(r.contact), wantsResult: r.wants_result === true, wantsTalk: r.wants_talk === true, createdAt: str(r.created_at) }));
}

/** Pessoa ou grupo indicado ao final de uma entrevista. */
export interface ReferralRow {
  id: string; interviewId: string | null; kind: ReferralKind; name: string; role: string; org: string; contact: string; note: string; mayCite: boolean; status: ReferralStatus; createdAt: string;
}

export async function loadReferrals(supabase: SupabaseClient, segmentId: string): Promise<ReferralRow[]> {
  const { data } = await supabase.from("validation_referrals").select("id,interview_id,kind,name,role,org,contact,note,may_cite,status,created_at").eq("segment_id", segmentId).order("created_at", { ascending: false });
  return ((data ?? []) as Row[]).map(toReferral);
}

/** As indicações feitas numa entrevista. */
export async function loadInterviewReferrals(supabase: SupabaseClient, interviewId: string): Promise<ReferralRow[]> {
  const { data } = await supabase.from("validation_referrals").select("id,interview_id,kind,name,role,org,contact,note,may_cite,status,created_at").eq("interview_id", interviewId).order("created_at");
  return ((data ?? []) as Row[]).map(toReferral);
}

const toReferral = (r: Row): ReferralRow => ({
  id: r.id as string, interviewId: (r.interview_id as string | null) ?? null, kind: r.kind === "grupo" ? "grupo" : "pessoa", name: str(r.name), role: str(r.role), org: str(r.org), contact: str(r.contact),
  note: str(r.note), mayCite: r.may_cite === true, status: (["contatada", "concluida", "descartada"] as const).find((x) => x === r.status) ?? "indicada", createdAt: str(r.created_at),
});
