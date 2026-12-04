import { requireSegmentAccess } from "@/lib/segment-data";
import { answerLabel, groupByProfile, summarizeCards, summarizeConcepts } from "@/lib/validation";
import { loadAnswers, loadCards, loadConcepts, loadInterviews, loadOfferReactions, loadReactions, loadReferrals, loadSuggestedCards } from "@/lib/validation-data";
import { buildReport } from "@/lib/validation-report";

/** Relatório da validação do segmento em Markdown (só entrevistas concluídas, sem nome de cliente). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, config, segment } = await requireSegmentAccess(id);
  const [cards, concepts, all, suggestedAll, referralsAll] = await Promise.all([loadCards(supabase, id), loadConcepts(supabase, id, new Map(config.bus.map((b) => [b.id, b.code]))), loadInterviews(supabase, id), loadSuggestedCards(supabase, id), loadReferrals(supabase, id)]);
  const o = new URL(req.url).searchParams.get("origem");
  const origem = o === "pesquisa" || o === "todas" ? o : "entrevistas";
  const interviews = all.filter((i) => i.status === "concluida" && (origem === "todas" || i.source === (origem === "pesquisa" ? "pesquisa" : "entrevista")));
  const ids = interviews.map((i) => i.id);
  const [answers, reactions, offerReactions] = await Promise.all([loadAnswers(supabase, ids), loadReactions(supabase, ids), loadOfferReactions(supabase, ids)]);
  const set = new Set(ids);
  const byId = new Map(interviews.map((i) => [i.id, i]));
  const suggested = suggestedAll.filter((c) => !c.dismissed && set.has(c.interviewId)).map((c) => ({
    text: c.text, who: [byId.get(c.interviewId)?.role, byId.get(c.interviewId)?.orgType].filter(Boolean).join(", "), where: answerLabel(answers.find((a) => a.cardId === c.id)),
  }));
  const body = buildReport({
    segmentName: segment.name, generatedOn: new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo" }).format(new Date()),
    interviews, cards, concepts, origem, suggested,
    referrals: { pessoas: referralsAll.filter((r) => r.kind === "pessoa").length, grupos: referralsAll.filter((r) => r.kind === "grupo").length },
    profiles: [
      { title: "Por tipo de instituição", groups: groupByProfile(interviews, "orgType", cards.map((c) => c.id), answers) },
      { title: "Por porte", groups: groupByProfile(interviews, "orgSize", cards.map((c) => c.id), answers) },
      { title: "Por estado", groups: groupByProfile(interviews, "region", cards.map((c) => c.id), answers) },
    ],
    cardStats: summarizeCards(cards.map((c) => c.id), answers, set), conceptStats: summarizeConcepts(concepts.map((c) => c.id), reactions, set, offerReactions),
  });
  const slug = segment.name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="validacao-${slug}${origem === "entrevistas" ? "" : `-${origem}`}.md"`, "Cache-Control": "no-store" } });
}
