"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { flash } from "@/lib/flash";
import { requireProfile } from "@/lib/session";
import {
  BUDGET_SOURCES, PRICING_MODELS, clip, isBuyMode, isMakesSense, isOfferRole, isPosition, isReferralKind, isReferralStatus, isReviewStatus, isSameDecider, isVerdict, pickKnown,
  type AnswerRow, type BudgetSource, type BuyMode, type MakesSense, type OfferRole, type PricingModel, type ReferralKind, type ReviewStatus, type SameDecider, type Verdict,
} from "@/lib/validation";
import type { SaveResult } from "@/app/actions/bu";
import { parseCardForm, parseConceptForm } from "@/lib/validation-form";

const DENIED = "Só a Diretoria Corporativa e o líder do segmento podem fazer isso.";
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isSort = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 9999;
const now = () => new Date().toISOString();
const denied = (e: { code?: string; message: string }) => (e.code === "42501" || /row-level security/i.test(e.message) ? DENIED : e.message);
const fail = (error: string): SaveResult => ({ ok: false, error });
const base = (segmentId: string) => `/segmento/${segmentId}/validacao`;

/* ---------- Etapa 1: revisão das dores ---------- */

/** Revisão de uma dor (segmento × oferta). O rascunho da hipótese continua como foi carregado; o pitch não é tocado. */
export async function saveReview(segmentId: string, offerId: string, v: { status: ReviewStatus; finalText: string; note: string }): Promise<SaveResult> {
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || !isUuid(offerId) || !isReviewStatus(v.status)) return fail("Dados inválidos.");
  const { data, error } = await supabase.from("validation_reviews")
    .upsert({ segment_id: segmentId, offer_id: offerId, status: v.status, final_text: clip(v.finalText, 4000), note: clip(v.note, 1000) }, { onConflict: "segment_id,offer_id" })
    .select("offer_id");
  if (error) return fail(denied(error));
  if (!data?.length) return fail(DENIED);
  return { ok: true, savedAt: now() };
}

/* ---------- Material: cartões e combinações ---------- */

export interface CardInput { text: string; roles: string; sources: string; active: boolean; /** posição na lista; em branco, vai para o fim */ sort?: number | null }

/** Cria (id = null) ou atualiza um cartão de dor. */
export async function saveCard(segmentId: string, id: string | null, v: CardInput): Promise<SaveResult & { id?: string }> {
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || (id !== null && !isUuid(id))) return fail("Dados inválidos.");
  const text = clip(v.text, 400);
  if (!text) return fail("Escreva o texto do cartão.");
  const row: Record<string, unknown> = { text, roles: clip(v.roles, 300), sources: clip(v.sources, 600), active: v.active !== false };
  if (isSort(v.sort)) row.sort = v.sort;
  if (id) {
    const { data, error } = await supabase.from("validation_cards").update(row).eq("id", id).eq("segment_id", segmentId).select("id");
    if (error) return fail(denied(error));
    if (!data?.length) return fail(DENIED);
    return { ok: true, savedAt: now(), id };
  }
  const { data: last } = await supabase.from("validation_cards").select("sort").eq("segment_id", segmentId).order("sort", { ascending: false }).limit(1);
  const sort = isSort(v.sort) ? v.sort : ((last?.[0]?.sort as number | undefined) ?? 0) + 1;
  const ins = await supabase.from("validation_cards").insert({ segment_id: segmentId, ...row, sort }).select("id");
  if (ins.error) return fail(denied(ins.error));
  if (!ins.data?.length) return fail(DENIED);
  return { ok: true, savedAt: now(), id: ins.data[0].id as string };
}

export interface ConceptOfferInput { offerId: string; role: OfferRole; label: string; blurb: string }
export interface ConceptInput { title: string; cardId: string | null; forWhom: string; problem: string; howPoints: string; changes: string; names: string[]; active: boolean; offers: ConceptOfferInput[]; /** posição na lista; em branco, vai para o fim */ sort?: number | null }

/** Liga as ofertas à combinação (na ordem recebida) e desativa as que saíram da lista. As reações já dadas ficam. */
async function syncConceptOffers(supabase: Awaited<ReturnType<typeof requireProfile>>["supabase"], segmentId: string, conceptId: string, offers: ConceptOfferInput[]): Promise<string | null> {
  const seen = new Set<string>();
  const rows = [];
  for (const o of offers) {
    if (!isUuid(o?.offerId) || !isOfferRole(o.role)) return "Dados inválidos.";
    if (seen.has(o.offerId)) continue;
    seen.add(o.offerId);
    rows.push({ concept_id: conceptId, offer_id: o.offerId, segment_id: segmentId, role: o.role, label: clip(o.label, 200), blurb: clip(o.blurb, 400), sort: rows.length, active: true });
  }
  if (rows.length) {
    const up = await supabase.from("validation_concept_offers").upsert(rows, { onConflict: "concept_id,offer_id" }).select("offer_id");
    if (up.error) return denied(up.error);
  }
  const cur = await supabase.from("validation_concept_offers").select("offer_id").eq("concept_id", conceptId).eq("active", true);
  if (cur.error) return denied(cur.error);
  const gone = (cur.data ?? []).map((r) => r.offer_id as string).filter((id) => !seen.has(id));
  if (gone.length) {
    const off = await supabase.from("validation_concept_offers").update({ active: false }).eq("concept_id", conceptId).in("offer_id", gone);
    if (off.error) return denied(off.error);
  }
  return null;
}

/** Cria (id = null) ou atualiza uma combinação a testar, com as ofertas que a compõem. */
export async function saveConcept(segmentId: string, id: string | null, v: ConceptInput): Promise<SaveResult & { id?: string }> {
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || (id !== null && !isUuid(id)) || (v.cardId !== null && !isUuid(v.cardId)) || !Array.isArray(v.offers)) return fail("Dados inválidos.");
  const title = clip(v.title, 200);
  if (!title) return fail("Escreva o título da combinação.");
  const names = [...new Set((Array.isArray(v.names) ? v.names : []).map((n) => clip(n, 200)).filter(Boolean))].slice(0, 4);
  const row: Record<string, unknown> = { title, card_id: v.cardId, for_whom: clip(v.forWhom, 400), problem: clip(v.problem, 600), how_points: clip(v.howPoints, 1200), changes: clip(v.changes, 600), names, active: v.active !== false };
  if (isSort(v.sort)) row.sort = v.sort;
  let conceptId = id;
  if (id) {
    const { data, error } = await supabase.from("validation_concepts").update(row).eq("id", id).eq("segment_id", segmentId).select("id");
    if (error) return fail(denied(error));
    if (!data?.length) return fail(DENIED);
  } else {
    const { data: last } = await supabase.from("validation_concepts").select("sort").eq("segment_id", segmentId).order("sort", { ascending: false }).limit(1);
    const sort = isSort(v.sort) ? v.sort : ((last?.[0]?.sort as number | undefined) ?? 0) + 1;
    const ins = await supabase.from("validation_concepts").insert({ segment_id: segmentId, ...row, sort }).select("id");
    if (ins.error) return fail(denied(ins.error));
    if (!ins.data?.length) return fail(DENIED);
    conceptId = ins.data[0].id as string;
  }
  const problem = await syncConceptOffers(supabase, segmentId, conceptId!, v.offers);
  if (problem) return fail(problem);
  return { ok: true, savedAt: now(), id: conceptId! };
}

type Table = "validation_cards" | "validation_concepts";

/** Exclui só o que ninguém usou ainda; o banco recusa o resto (as respostas dos clientes não se perdem). */
async function deleteItem(table: Table, segmentId: string, id: string): Promise<SaveResult> {
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || !isUuid(id)) return fail("Dados inválidos.");
  const used = table === "validation_cards"
    ? await supabase.from("validation_answers").select("interview_id", { count: "exact", head: true }).eq("card_id", id)
    : await supabase.from("validation_reactions").select("interview_id", { count: "exact", head: true }).eq("concept_id", id);
  if (used.error) return fail(denied(used.error));
  if (used.count) return fail(table === "validation_cards" ? "Este cartão já tem respostas de entrevistas. Desative-o em vez de excluir." : "Esta combinação já tem reações de entrevistas. Desative-a em vez de excluir.");
  const { data, error } = await supabase.from(table).delete().eq("id", id).eq("segment_id", segmentId).select("id");
  if (error) return fail(error.code === "23503" ? error.message : denied(error));
  if (!data?.length) return fail(DENIED);
  return { ok: true, savedAt: now() };
}

/* ---------- Formulários de cadastro (telas Combinações e Cartões de dor) ---------- */

const CONCEPTS = "/admin/combinacoes";
const CARDS = "/admin/cartoes";

/** Cria ou atualiza uma combinação a partir do formulário de cadastro; os erros voltam ao formulário. */
export async function saveConceptForm(fd: FormData) {
  const { segmentId, id, input } = parseConceptForm(fd);
  const form = id ? `${CONCEPTS}/${id}` : `${CONCEPTS}/novo?segmento=${segmentId}`;
  const r = await saveConcept(segmentId, id, input);
  if (!r.ok) flash(form, "erro", r.error);
  revalidatePath(CONCEPTS);
  revalidatePath(`${base(segmentId)}/entrevista`, "layout");
  flash(id ? form : `${CONCEPTS}?segmento=${segmentId}`, "ok", id ? "Combinação atualizada." : "Combinação cadastrada.");
}

export async function saveCardForm(fd: FormData) {
  const { segmentId, id, input } = parseCardForm(fd);
  const form = id ? `${CARDS}/${id}` : `${CARDS}/novo?segmento=${segmentId}`;
  const r = await saveCard(segmentId, id, input);
  if (!r.ok) flash(form, "erro", r.error);
  revalidatePath(CARDS);
  flash(id ? form : `${CARDS}?segmento=${segmentId}`, "ok", id ? "Cartão atualizado." : "Cartão cadastrado.");
}

export async function deleteConceptForm(fd: FormData) {
  const segmentId = String(fd.get("segment_id")), id = String(fd.get("id"));
  const r = await deleteItem("validation_concepts", segmentId, id);
  if (!r.ok) flash(`${CONCEPTS}/${id}`, "erro", r.error);
  revalidatePath(CONCEPTS);
  flash(`${CONCEPTS}?segmento=${segmentId}`, "ok", "Combinação excluída.");
}

export async function deleteCardForm(fd: FormData) {
  const segmentId = String(fd.get("segment_id")), id = String(fd.get("id"));
  const r = await deleteItem("validation_cards", segmentId, id);
  if (!r.ok) flash(`${CARDS}/${id}`, "erro", r.error);
  revalidatePath(CARDS);
  flash(`${CARDS}?segmento=${segmentId}`, "ok", "Cartão excluído.");
}

/* ---------- Entrevistas ---------- */

/** Abre uma entrevista e vai direto para a tela dela. */
export async function startInterview(fd: FormData) {
  const segmentId = String(fd.get("segment_id"));
  const back = base(segmentId);
  const { supabase, profile } = await requireProfile();
  if (!isUuid(segmentId)) flash(back, "erro", "Dados inválidos.");
  const heldOn = String(fd.get("held_on") ?? "");
  const row: Record<string, unknown> = {
    segment_id: segmentId,
    role: clip(fd.get("role"), 120), org_type: clip(fd.get("org_type"), 120), org_size: clip(fd.get("org_size"), 120),
    conductor: clip(profile.full_name || profile.email, 200),
  };
  if (isDate(heldOn)) row.held_on = heldOn;
  const { data, error } = await supabase.from("validation_interviews").insert(row).select("id");
  if (error) flash(back, "erro", denied(error));
  if (!data?.length) flash(back, "erro", DENIED);
  revalidatePath(back);
  redirect(`${back}/entrevista/${data![0].id}`);
}

export interface InterviewInput { role: string; orgType: string; orgSize: string; heldOn: string; openNotes: string; quotes: string; followUp: string }

/** Dados da entrevista e o registro de depois da conversa (autosave). */
export async function saveInterview(interviewId: string, v: InterviewInput): Promise<SaveResult> {
  const { supabase } = await requireProfile();
  if (!isUuid(interviewId)) return fail("Dados inválidos.");
  const row: Record<string, unknown> = {
    role: clip(v.role, 120), org_type: clip(v.orgType, 120), org_size: clip(v.orgSize, 120),
    open_notes: clip(v.openNotes, 6000), quotes: clip(v.quotes, 4000), follow_up: clip(v.followUp, 2000),
  };
  if (isDate(v.heldOn)) row.held_on = v.heldOn;
  const { data, error } = await supabase.from("validation_interviews").update(row).eq("id", interviewId).select("id");
  if (error) return fail(denied(error));
  if (!data?.length) return fail(DENIED);
  return { ok: true, savedAt: now() };
}

/** Painel de cartões: grava o que está posicionado e apaga o que voltou para "por posicionar". */
export async function saveBoard(interviewId: string, answers: AnswerRow[]): Promise<SaveResult> {
  const { supabase } = await requireProfile();
  if (!isUuid(interviewId) || !Array.isArray(answers)) return fail("Dados inválidos.");
  const rows = [];
  for (const a of answers) {
    if (!isUuid(a?.cardId) || !isPosition(a.position)) return fail("Dados inválidos.");
    const rank = a.position === "acontece" && Number.isInteger(a.rank) && (a.rank as number) >= 1 ? a.rank : null;
    rows.push({ interview_id: interviewId, card_id: a.cardId, position: a.position, rank, comment: clip(a.comment, 1000), updated_at: now() });
  }
  const own = await supabase.from("validation_interviews").select("id").eq("id", interviewId).maybeSingle();
  if (!own.data) return fail(DENIED);
  const keep = new Set(rows.map((r) => r.card_id));
  const current = await supabase.from("validation_answers").select("card_id").eq("interview_id", interviewId);
  if (current.error) return fail(denied(current.error));
  const gone = (current.data ?? []).map((r) => r.card_id as string).filter((id) => !keep.has(id));
  if (gone.length) {
    const del = await supabase.from("validation_answers").delete().eq("interview_id", interviewId).in("card_id", gone);
    if (del.error) return fail(denied(del.error));
  }
  if (rows.length) {
    const up = await supabase.from("validation_answers").upsert(rows, { onConflict: "interview_id,card_id" });
    if (up.error) return fail(denied(up.error));
  }
  return { ok: true, savedAt: now() };
}

export interface OfferReactionInput { verdict: Verdict | null; decider: string; note: string }
export interface ReactionInput {
  makesSense: MakesSense | null; buyMode: BuyMode | null; sameDecider: SameDecider | null; buyer: string; barrier: string; missing: string; preferredName: string; ownName: string;
  /** modelo comercial: como preferiria contratar, de onde sairia o orçamento, do que isso depende e o que aceleraria o fechamento */
  pricingModels: PricingModel[]; budgetSources: BudgetSource[]; dependsOn: string; accelerator: string;
  offers: Record<string, OfferReactionInput>;
}

/** Reação do cliente a uma combinação e a cada oferta dela (autosave). Oferta sem nenhuma resposta não ocupa linha. */
export async function saveReaction(interviewId: string, conceptId: string, v: ReactionInput): Promise<SaveResult> {
  const { supabase } = await requireProfile();
  if (!isUuid(interviewId) || !isUuid(conceptId)) return fail("Dados inválidos.");
  if ((v.makesSense !== null && !isMakesSense(v.makesSense)) || (v.buyMode !== null && !isBuyMode(v.buyMode)) || (v.sameDecider !== null && !isSameDecider(v.sameDecider))) return fail("Dados inválidos.");
  const offers = Object.entries(v.offers ?? {});
  const keep = [], drop: string[] = [];
  for (const [offerId, o] of offers) {
    if (!isUuid(offerId) || (o.verdict !== null && !isVerdict(o.verdict))) return fail("Dados inválidos.");
    if (o.verdict === null && !clip(o.decider, 300) && !clip(o.note, 600)) drop.push(offerId);
    else keep.push({ interview_id: interviewId, concept_id: conceptId, offer_id: offerId, verdict: o.verdict, decider: clip(o.decider, 300), note: clip(o.note, 600), updated_at: now() });
  }
  const { data, error } = await supabase.from("validation_reactions").upsert({
    interview_id: interviewId, concept_id: conceptId, makes_sense: v.makesSense, buy_mode: v.buyMode, same_decider: v.sameDecider,
    buyer: clip(v.buyer, 400), barrier: clip(v.barrier, 600), missing: clip(v.missing, 600),
    preferred_name: clip(v.preferredName, 200), own_name: clip(v.ownName, 200),
    pricing_models: pickKnown(PRICING_MODELS, v.pricingModels), budget_sources: pickKnown(BUDGET_SOURCES, v.budgetSources),
    depends_on: clip(v.dependsOn, 600), accelerator: clip(v.accelerator, 600), updated_at: now(),
  }, { onConflict: "interview_id,concept_id" }).select("concept_id");
  if (error) return fail(denied(error));
  if (!data?.length) return fail(DENIED);
  if (keep.length) {
    const up = await supabase.from("validation_offer_reactions").upsert(keep, { onConflict: "interview_id,concept_id,offer_id" });
    if (up.error) return fail(denied(up.error));
  }
  if (drop.length) {
    const del = await supabase.from("validation_offer_reactions").delete().eq("interview_id", interviewId).eq("concept_id", conceptId).in("offer_id", drop);
    if (del.error) return fail(denied(del.error));
  }
  return { ok: true, savedAt: now() };
}

/** Conclui a entrevista (passa a contar para a meta) ou a reabre. */
export async function setInterviewDone(interviewId: string, done: boolean): Promise<SaveResult> {
  const { supabase } = await requireProfile();
  if (!isUuid(interviewId)) return fail("Dados inválidos.");
  if (done) {
    const { data: iv } = await supabase.from("validation_interviews").select("role").eq("id", interviewId).maybeSingle();
    if (!iv) return fail(DENIED);
    if (!String(iv.role ?? "").trim()) return fail("Informe o cargo do entrevistado antes de concluir.");
    const { count } = await supabase.from("validation_answers").select("card_id", { count: "exact", head: true }).eq("interview_id", interviewId);
    if (!count) return fail("Posicione pelo menos um cartão antes de concluir.");
  }
  const { data, error } = await supabase.from("validation_interviews").update({ status: done ? "concluida" : "em_andamento" }).eq("id", interviewId).select("segment_id");
  if (error) return fail(denied(error));
  if (!data?.length) return fail(DENIED);
  revalidatePath(base(data[0].segment_id as string));
  return { ok: true, savedAt: now() };
}

/** Apaga uma entrevista (por exemplo, a de teste) com tudo o que tem dentro. */
export async function deleteInterview(fd: FormData) {
  const segmentId = String(fd.get("segment_id"));
  const interviewId = String(fd.get("interview_id"));
  const back = fd.get("tab") === "pesquisa" ? `${base(segmentId)}?tab=pesquisa` : base(segmentId);
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || !isUuid(interviewId)) flash(back, "erro", "Dados inválidos.");
  const { data, error } = await supabase.from("validation_interviews").delete().eq("id", interviewId).eq("segment_id", segmentId).select("id");
  if (error) flash(back, "erro", denied(error));
  if (!data?.length) flash(back, "erro", DENIED);
  revalidatePath(base(segmentId));
  flash(back, "ok", "Resposta apagada.");
}

/* ---------- Cartão em branco: dores que o cliente acrescenta ---------- */

/** O cliente citou uma dor que não estava nos cartões: vira um cartão preso a esta entrevista, para ele posicionar e ordenar. */
export async function addInterviewCard(interviewId: string, text: string): Promise<SaveResult & { id?: string }> {
  const { supabase } = await requireProfile();
  if (!isUuid(interviewId)) return fail("Dados inválidos.");
  const t = clip(text, 400);
  if (!t) return fail("Escreva a dor com as palavras do cliente.");
  const { data: iv } = await supabase.from("validation_interviews").select("segment_id").eq("id", interviewId).maybeSingle();
  if (!iv) return fail(DENIED);
  const ins = await supabase.from("validation_cards").insert({ segment_id: iv.segment_id, interview_id: interviewId, text: t, active: false, sort: 0 }).select("id");
  if (ins.error) return fail(denied(ins.error));
  if (!ins.data?.length) return fail(DENIED);
  return { ok: true, savedAt: now(), id: ins.data[0].id as string };
}

/** Tira um cartão em branco da entrevista (a posição dele sai junto). */
export async function removeInterviewCard(interviewId: string, cardId: string): Promise<SaveResult> {
  const { supabase } = await requireProfile();
  if (!isUuid(interviewId) || !isUuid(cardId)) return fail("Dados inválidos.");
  const { data, error } = await supabase.from("validation_cards").delete().eq("id", cardId).eq("interview_id", interviewId).select("id");
  if (error) return fail(denied(error));
  if (!data?.length) return fail(DENIED);
  return { ok: true, savedAt: now() };
}

const results = (segmentId: string) => `${base(segmentId)}?tab=resultados`;

/** O líder promove a dor sugerida: ela vira cartão do segmento, entra nas próximas entrevistas e na pesquisa por link. */
export async function promoteSuggestedCardForm(fd: FormData) {
  const segmentId = String(fd.get("segment_id") ?? ""), id = String(fd.get("id") ?? "");
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || !isUuid(id)) flash(results(segmentId), "erro", "Dados inválidos.");
  const { data: last } = await supabase.from("validation_cards").select("sort").eq("segment_id", segmentId).is("interview_id", null).order("sort", { ascending: false }).limit(1);
  const sort = ((last?.[0]?.sort as number | undefined) ?? 0) + 1;
  const { data, error } = await supabase.from("validation_cards").update({ interview_id: null, active: true, dismissed: false, sort }).eq("id", id).eq("segment_id", segmentId).not("interview_id", "is", null).select("id");
  if (error) flash(results(segmentId), "erro", denied(error));
  if (!data?.length) flash(results(segmentId), "erro", DENIED);
  revalidatePath(base(segmentId));
  flash(results(segmentId), "ok", "Dor promovida: já é um cartão do segmento.");
}

/** Descarta (ou reabre) uma dor sugerida. Ela continua nas respostas da entrevista de onde veio. */
export async function dismissSuggestedCardForm(fd: FormData) {
  const segmentId = String(fd.get("segment_id") ?? ""), id = String(fd.get("id") ?? ""), dismissed = fd.get("dismissed") === "1";
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || !isUuid(id)) flash(results(segmentId), "erro", "Dados inválidos.");
  const { data, error } = await supabase.from("validation_cards").update({ dismissed }).eq("id", id).eq("segment_id", segmentId).not("interview_id", "is", null).select("id");
  if (error) flash(results(segmentId), "erro", denied(error));
  if (!data?.length) flash(results(segmentId), "erro", DENIED);
  revalidatePath(base(segmentId));
  flash(results(segmentId), "ok", dismissed ? "Dor descartada." : "Dor reaberta.");
}

/* ---------- Indicações: pessoas a ouvir e grupos para a pesquisa por link ---------- */

export interface ReferralInput { kind: ReferralKind; name: string; role: string; org: string; contact: string; note: string; mayCite: boolean }

/** Anota quem o entrevistado indicou (pessoa) ou o grupo para o qual enviaria a pesquisa. */
export async function addReferral(interviewId: string, v: ReferralInput): Promise<SaveResult & { id?: string }> {
  const { supabase } = await requireProfile();
  if (!isUuid(interviewId) || !isReferralKind(v.kind)) return fail("Dados inválidos.");
  const name = clip(v.name, 200);
  if (!name) return fail(v.kind === "grupo" ? "Diga o nome do grupo." : "Diga o nome da pessoa.");
  const { data: iv } = await supabase.from("validation_interviews").select("segment_id").eq("id", interviewId).maybeSingle();
  if (!iv) return fail(DENIED);
  const ins = await supabase.from("validation_referrals").insert({
    segment_id: iv.segment_id, interview_id: interviewId, kind: v.kind, name, role: clip(v.role, 200), org: clip(v.org, 200),
    contact: clip(v.contact, 300), note: clip(v.note, 600), may_cite: v.mayCite === true,
  }).select("id");
  if (ins.error) return fail(denied(ins.error));
  if (!ins.data?.length) return fail(DENIED);
  revalidatePath(base(iv.segment_id as string));
  return { ok: true, savedAt: now(), id: ins.data[0].id as string };
}

/** Apaga uma indicação feita por engano (a partir da entrevista). */
export async function removeReferral(interviewId: string, id: string): Promise<SaveResult> {
  const { supabase } = await requireProfile();
  if (!isUuid(interviewId) || !isUuid(id)) return fail("Dados inválidos.");
  const { data, error } = await supabase.from("validation_referrals").delete().eq("id", id).eq("interview_id", interviewId).select("segment_id");
  if (error) return fail(denied(error));
  if (!data?.length) return fail(DENIED);
  revalidatePath(base(data[0].segment_id as string));
  return { ok: true, savedAt: now() };
}

const referralsTab = (segmentId: string) => `${base(segmentId)}?tab=indicacoes`;

/** O líder acompanha cada indicação: indicada, contatada, ouvida (ou pesquisa enviada) ou descartada. */
export async function setReferralStatusForm(fd: FormData) {
  const segmentId = String(fd.get("segment_id") ?? ""), id = String(fd.get("id") ?? ""), status = String(fd.get("status") ?? "");
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || !isUuid(id) || !isReferralStatus(status)) flash(referralsTab(segmentId), "erro", "Dados inválidos.");
  const { data, error } = await supabase.from("validation_referrals").update({ status }).eq("id", id).eq("segment_id", segmentId).select("id");
  if (error) flash(referralsTab(segmentId), "erro", denied(error));
  if (!data?.length) flash(referralsTab(segmentId), "erro", DENIED);
  revalidatePath(base(segmentId));
  flash(referralsTab(segmentId), "ok", "Indicação atualizada.");
}

/** Apaga uma indicação (por exemplo, depois de usada ou a pedido da pessoa). */
export async function deleteReferralForm(fd: FormData) {
  const segmentId = String(fd.get("segment_id") ?? ""), id = String(fd.get("id") ?? "");
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || !isUuid(id)) flash(referralsTab(segmentId), "erro", "Dados inválidos.");
  const { data, error } = await supabase.from("validation_referrals").delete().eq("id", id).eq("segment_id", segmentId).select("id");
  if (error) flash(referralsTab(segmentId), "erro", denied(error));
  if (!data?.length) flash(referralsTab(segmentId), "erro", DENIED);
  revalidatePath(base(segmentId));
  flash(referralsTab(segmentId), "ok", "Indicação apagada.");
}
