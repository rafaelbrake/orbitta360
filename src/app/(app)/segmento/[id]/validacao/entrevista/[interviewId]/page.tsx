import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { InterviewRoom } from "@/components/InterviewRoom";
import { requireSegmentAccess } from "@/lib/segment-data";
import { loadAnswers, loadCards, loadConcepts, loadInterview, loadInterviewCards, loadInterviewReferrals, loadInterviews, loadOfferReactions, loadReactions } from "@/lib/validation-data";
import type { OfferReactionInput, ReactionInput } from "@/app/actions/validation";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Uma entrevista: conversa, cartões de dor, combinações e registro. */
export default async function EntrevistaPage({ params, searchParams }: { params: Promise<{ id: string; interviewId: string }>; searchParams: SP }) {
  const { id, interviewId } = await params;
  const sp = await searchParams;
  const { supabase, config, segment } = await requireSegmentAccess(id);
  if (!/^[0-9a-f-]{36}$/i.test(interviewId)) notFound();
  const interview = await loadInterview(supabase, id, interviewId);
  if (!interview) notFound();
  const [allCards, blankCards, referrals, allConcepts, answers, reactions, offerReactions, others] = await Promise.all([loadCards(supabase, id), loadInterviewCards(supabase, interviewId), loadInterviewReferrals(supabase, interviewId), loadConcepts(supabase, id, new Map(config.bus.map((b) => [b.id, b.code]))), loadAnswers(supabase, [interviewId]), loadReactions(supabase, [interviewId]), loadOfferReactions(supabase, [interviewId]), loadInterviews(supabase, id)]);
  // Quantas reações cada combinação já tem nas outras entrevistas (a pesquisa por link não entra): o roteiro puxa as menos testadas
  const otherIds = others.filter((i) => i.source === "entrevista" && i.id !== interviewId).map((i) => i.id);
  const coverage: Record<string, number> = {};
  for (const r of await loadReactions(supabase, otherIds)) if (r.makesSense !== null) coverage[r.conceptId] = (coverage[r.conceptId] ?? 0) + 1;

  // Cartões e combinações desativados continuam aparecendo se esta entrevista já tem resposta ou reação neles
  const answered = new Set(answers.map((a) => a.cardId));
  const reacted = new Set(reactions.map((r) => r.conceptId));
  const cards = allCards.filter((c) => c.active || answered.has(c.id));
  // Ofertas desativadas continuam aparecendo se esta entrevista já tem reação nelas
  const offerReacted = new Set(offerReactions.map((o) => `${o.conceptId}|${o.offerId}`));
  const concepts = allConcepts.filter((c) => c.active || reacted.has(c.id)).map((c) => ({ ...c, offers: c.offers.filter((o) => o.active || offerReacted.has(`${c.id}|${o.offerId}`)) }));
  const reactionMap: Record<string, ReactionInput> = Object.fromEntries(reactions.map((r) => [r.conceptId, {
    makesSense: r.makesSense, buyMode: r.buyMode, sameDecider: r.sameDecider, buyer: r.buyer, barrier: r.barrier, missing: r.missing, preferredName: r.preferredName, ownName: r.ownName,
    pricingModels: r.pricingModels, budgetSources: r.budgetSources, dependsOn: r.dependsOn, accelerator: r.accelerator,
    offers: Object.fromEntries(offerReactions.filter((o) => o.conceptId === r.conceptId).map((o): [string, OfferReactionInput] => [o.offerId, { verdict: o.verdict, decider: o.decider, note: o.note }])),
  }]));

  return (
    <div>
      <Flash ok={sp.ok} erro={sp.erro} />
      <InterviewRoom
        segmentName={segment.name} interview={interview}
        cards={cards.map((c) => ({ id: c.id, text: c.text, roles: c.roles, sources: c.sources }))} blankCards={blankCards.map((c) => ({ id: c.id, text: c.text, roles: "", sources: "" }))}
        concepts={concepts} coverage={coverage} referrals={referrals}
        answers={answers.map(({ cardId, position, rank, comment }) => ({ cardId, position, rank, comment }))} reactions={reactionMap}
        backHref={`/segmento/${id}/validacao`}
      />
    </div>
  );
}
