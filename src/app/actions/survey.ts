"use server";

import { revalidatePath } from "next/cache";
import { flash } from "@/lib/flash";
import { requireProfile } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { isToken } from "@/lib/survey-public";
import {
  BUDGET_SOURCES, PRICING_MODELS, SURVEY_MAX_RESPONSES, clip, isBuyMode, isMakesSense, isPosition, isUf, optionLines, pickKnown,
  type AnswerRow, type BudgetSource, type BuyMode, type MakesSense, type PricingModel,
} from "@/lib/validation";
import type { SaveResult } from "@/app/actions/bu";

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const now = () => new Date().toISOString();
const fail = (error: string): SaveResult => ({ ok: false, error });
const CLOSED = "Esta pesquisa foi encerrada. Obrigado pelo interesse.";
const GENERIC = "Não foi possível salvar agora. Tente de novo em instantes.";

/* ------------------------------------------------------------------ */
/* Página pública: sem login. Tudo passa pelo token da campanha e pelo */
/* id da resposta (sorteado no servidor), e grava com a service role.  */
/* ------------------------------------------------------------------ */

type Db = ReturnType<typeof createAdminClient>;

/** A campanha aberta do token e a resposta (ainda em andamento) que pertence a ela. */
async function ownResponse(db: Db, token: string, id: string): Promise<{ ok: true; segmentId: string } | { ok: false; error: string }> {
  if (!isToken(token) || !isUuid(id)) return { ok: false, error: "Link inválido." };
  const { data: s } = await db.from("validation_surveys").select("id,segment_id,status").eq("token", token).maybeSingle();
  if (!s) return { ok: false, error: "Link inválido." };
  if (s.status !== "aberta") return { ok: false, error: CLOSED };
  const { data: iv } = await db.from("validation_interviews").select("id,status").eq("id", id).eq("survey_id", s.id as string).eq("source", "pesquisa").maybeSingle();
  if (!iv) return { ok: false, error: "Resposta não encontrada. Recarregue a página." };
  if (iv.status === "concluida") return { ok: false, error: "Esta resposta já foi enviada." };
  return { ok: true, segmentId: s.segment_id as string };
}

export interface SurveyProfileInput { role: string; orgType: string; orgSize: string; region: string }

/** Abre uma resposta com o perfil de quem responde. `trap` é o campo-armadilha contra robôs (tem de vir vazio). */
export async function startSurvey(token: string, p: SurveyProfileInput, trap: string): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!isToken(token)) return { ok: false, error: "Link inválido." };
  if (trap.trim()) return { ok: false, error: GENERIC };
  const role = clip(p?.role, 120);
  if (role.length < 2) return { ok: false, error: "Diga o seu cargo ou função." };
  const db = createAdminClient();
  const { data: s } = await db.from("validation_surveys").select("id,segment_id,label,status,org_types,org_sizes,ask_region").eq("token", token).maybeSingle();
  if (!s) return { ok: false, error: "Link inválido." };
  if (s.status !== "aberta") return { ok: false, error: CLOSED };
  const types = optionLines(String(s.org_types ?? "")), sizes = optionLines(String(s.org_sizes ?? ""));
  const orgType = clip(p.orgType, 120), orgSize = clip(p.orgSize, 120);
  if (types.length && !orgType) return { ok: false, error: "Escolha o tipo da sua instituição." };
  if (sizes.length && !orgSize) return { ok: false, error: "Escolha o porte da sua instituição." };
  const region = s.ask_region !== false && isUf(p.region) ? p.region : "";
  const { count } = await db.from("validation_interviews").select("id", { count: "exact", head: true }).eq("survey_id", s.id as string);
  if ((count ?? 0) >= SURVEY_MAX_RESPONSES) return { ok: false, error: CLOSED };
  const { data, error } = await db.from("validation_interviews").insert({
    segment_id: s.segment_id, source: "pesquisa", survey_id: s.id, role, org_type: orgType, org_size: orgSize, region, conductor: clip(`Pesquisa: ${s.label}`, 200),
  }).select("id");
  if (error || !data?.length) return { ok: false, error: GENERIC };
  return { ok: true, id: data[0].id as string };
}

export interface SurveyReactionInput {
  makesSense: MakesSense | null; buyMode: BuyMode | null; preferredName: string; ownName: string; missing: string;
  pricingModels: PricingModel[]; budgetSources: BudgetSource[]; accelerator: string;
}
export interface SurveyProgress { answers: AnswerRow[]; reactions: Record<string, SurveyReactionInput> }

/** Retoma uma resposta em andamento (quem fechou a aba e voltou). */
export async function resumeSurvey(token: string, id: string): Promise<({ ok: true } & SurveyProgress) | { ok: false; error: string }> {
  const db = createAdminClient();
  const own = await ownResponse(db, token, id);
  if (!own.ok) return own;
  const [a, r] = await Promise.all([
    db.from("validation_answers").select("card_id,position,rank,comment").eq("interview_id", id),
    db.from("validation_reactions").select("concept_id,makes_sense,buy_mode,preferred_name,own_name,missing,pricing_models,budget_sources,accelerator").eq("interview_id", id),
  ]);
  return {
    ok: true,
    answers: (a.data ?? []).map((x) => ({ cardId: x.card_id as string, position: x.position as AnswerRow["position"], rank: x.rank === null ? null : Number(x.rank), comment: String(x.comment ?? "") })),
    reactions: Object.fromEntries((r.data ?? []).map((x) => [x.concept_id as string, {
      makesSense: (x.makes_sense as MakesSense | null) ?? null, buyMode: (x.buy_mode as BuyMode | null) ?? null,
      preferredName: String(x.preferred_name ?? ""), ownName: String(x.own_name ?? ""), missing: String(x.missing ?? ""),
      pricingModels: pickKnown(PRICING_MODELS, x.pricing_models), budgetSources: pickKnown(BUDGET_SOURCES, x.budget_sources), accelerator: String(x.accelerator ?? ""),
    }])),
  };
}

/** Posição de cada cartão e a ordem dos que mais pesam (autosave). */
export async function saveSurveyAnswers(token: string, id: string, answers: AnswerRow[]): Promise<SaveResult> {
  if (!Array.isArray(answers) || answers.length > 100) return fail("Dados inválidos.");
  const db = createAdminClient();
  const own = await ownResponse(db, token, id);
  if (!own.ok) return fail(own.error);
  const { data: valid } = await db.from("validation_cards").select("id").eq("segment_id", own.segmentId).eq("active", true);
  const ok = new Set((valid ?? []).map((c) => c.id as string));
  const rows = [];
  for (const a of answers) {
    if (!isUuid(a?.cardId) || !isPosition(a.position) || !ok.has(a.cardId)) return fail("Dados inválidos.");
    const rank = a.position === "acontece" && Number.isInteger(a.rank) && (a.rank as number) >= 1 && (a.rank as number) <= 10 ? a.rank : null;
    rows.push({ interview_id: id, card_id: a.cardId, position: a.position, rank, comment: clip(a.comment, 600), updated_at: now() });
  }
  const keep = new Set(rows.map((r) => r.card_id));
  const cur = await db.from("validation_answers").select("card_id").eq("interview_id", id);
  const gone = (cur.data ?? []).map((r) => r.card_id as string).filter((c) => !keep.has(c));
  if (gone.length) await db.from("validation_answers").delete().eq("interview_id", id).in("card_id", gone);
  if (rows.length) {
    const up = await db.from("validation_answers").upsert(rows, { onConflict: "interview_id,card_id" });
    if (up.error) return fail(GENERIC);
  }
  return { ok: true, savedAt: now() };
}

/** Reação a uma combinação (autosave). */
export async function saveSurveyReaction(token: string, id: string, conceptId: string, v: SurveyReactionInput): Promise<SaveResult> {
  if (!isUuid(conceptId) || (v.makesSense !== null && !isMakesSense(v.makesSense)) || (v.buyMode !== null && !isBuyMode(v.buyMode))) return fail("Dados inválidos.");
  const db = createAdminClient();
  const own = await ownResponse(db, token, id);
  if (!own.ok) return fail(own.error);
  const { data: c } = await db.from("validation_concepts").select("id").eq("id", conceptId).eq("segment_id", own.segmentId).eq("active", true).maybeSingle();
  if (!c) return fail("Dados inválidos.");
  const { error } = await db.from("validation_reactions").upsert({
    interview_id: id, concept_id: conceptId, makes_sense: v.makesSense, buy_mode: v.buyMode,
    preferred_name: clip(v.preferredName, 200), own_name: clip(v.ownName, 200), missing: clip(v.missing, 600),
    pricing_models: pickKnown(PRICING_MODELS, v.pricingModels), budget_sources: pickKnown(BUDGET_SOURCES, v.budgetSources), accelerator: clip(v.accelerator, 600), updated_at: now(),
  }, { onConflict: "interview_id,concept_id" });
  if (error) return fail(GENERIC);
  return { ok: true, savedAt: now() };
}

export interface SurveyFinishInput { missingPain: string; comment: string; contact: string; wantsResult: boolean; wantsTalk: boolean }

/** Envia a resposta: ela passa a contar nos resultados. O contato (opcional) é guardado à parte, sem ligação com a resposta. */
export async function finishSurvey(token: string, id: string, v: SurveyFinishInput): Promise<SaveResult> {
  const db = createAdminClient();
  const own = await ownResponse(db, token, id);
  if (!own.ok) return fail(own.error);
  const { count } = await db.from("validation_answers").select("card_id", { count: "exact", head: true }).eq("interview_id", id);
  if (!count) return fail("Responda pelo menos uma das dores antes de enviar.");
  const { data: s } = await db.from("validation_surveys").select("id").eq("token", token).maybeSingle();
  const upd = await db.from("validation_interviews").update({
    status: "concluida", open_notes: clip(v.missingPain, 2000), quotes: clip(v.comment, 2000),
  }).eq("id", id).select("id");
  if (upd.error || !upd.data?.length) return fail(GENERIC);
  const contact = clip(v.contact, 200);
  if (contact && s) await db.from("validation_survey_contacts").insert({ survey_id: s.id, segment_id: own.segmentId, contact, wants_result: v.wantsResult !== false, wants_talk: v.wantsTalk === true });
  return { ok: true, savedAt: now() };
}

/* ------------------------------------------------------------------ */
/* Líder do segmento e Diretoria: campanhas e respostas                */
/* ------------------------------------------------------------------ */

const DENIED = "Só a Diretoria Corporativa e o líder do segmento podem fazer isso.";
const back = (segmentId: string) => `/segmento/${segmentId}/validacao?tab=pesquisa`;

/** Cria (sem id) ou atualiza uma campanha. Os erros voltam à tela. */
export async function saveSurveyForm(fd: FormData) {
  const segmentId = String(fd.get("segment_id") ?? ""), id = String(fd.get("id") ?? "") || null;
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || (id && !isUuid(id))) flash(back(segmentId), "erro", "Dados inválidos.");
  const label = clip(fd.get("label"), 120);
  if (!label) flash(back(segmentId), "erro", "Dê um nome à campanha, por exemplo o grupo que vai responder.");
  const row = {
    label, intro: clip(fd.get("intro"), 600), org_types: optionLines(String(fd.get("org_types") ?? "")).join("\n"), org_sizes: optionLines(String(fd.get("org_sizes") ?? "")).join("\n"),
    ask_region: fd.get("ask_region") === "on",
  };
  const res = id
    ? await supabase.from("validation_surveys").update(row).eq("id", id).eq("segment_id", segmentId).select("id")
    : await supabase.from("validation_surveys").insert({ segment_id: segmentId, ...row }).select("id");
  if (res.error) flash(back(segmentId), "erro", res.error.code === "42501" ? DENIED : res.error.message);
  if (!res.data?.length) flash(back(segmentId), "erro", DENIED);
  revalidatePath(back(segmentId).split("?")[0]);
  flash(back(segmentId), "ok", id ? "Campanha atualizada." : "Campanha criada. Copie o link e envie ao grupo.");
}

/** Encerra (o link deixa de aceitar respostas) ou reabre uma campanha. */
export async function setSurveyStatusForm(fd: FormData) {
  const segmentId = String(fd.get("segment_id") ?? ""), id = String(fd.get("id") ?? ""), open = fd.get("open") === "1";
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || !isUuid(id)) flash(back(segmentId), "erro", "Dados inválidos.");
  const { data, error } = await supabase.from("validation_surveys").update({ status: open ? "aberta" : "encerrada" }).eq("id", id).eq("segment_id", segmentId).select("id");
  if (error) flash(back(segmentId), "erro", error.code === "42501" ? DENIED : error.message);
  if (!data?.length) flash(back(segmentId), "erro", DENIED);
  revalidatePath(back(segmentId).split("?")[0]);
  flash(back(segmentId), "ok", open ? "Campanha reaberta." : "Campanha encerrada: o link não aceita mais respostas.");
}

/** Apaga um contato depois de usado. */
export async function deleteSurveyContactForm(fd: FormData) {
  const segmentId = String(fd.get("segment_id") ?? ""), id = String(fd.get("id") ?? "");
  const { supabase } = await requireProfile();
  if (!isUuid(segmentId) || !isUuid(id)) flash(back(segmentId), "erro", "Dados inválidos.");
  const { data, error } = await supabase.from("validation_survey_contacts").delete().eq("id", id).eq("segment_id", segmentId).select("id");
  if (error) flash(back(segmentId), "erro", error.code === "42501" ? DENIED : error.message);
  if (!data?.length) flash(back(segmentId), "erro", DENIED);
  revalidatePath(back(segmentId).split("?")[0]);
  flash(back(segmentId), "ok", "Contato apagado.");
}
