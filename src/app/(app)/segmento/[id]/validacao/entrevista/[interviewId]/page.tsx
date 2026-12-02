import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { InterviewRoom } from "@/components/InterviewRoom";
import { requireSegmentAccess } from "@/lib/segment-data";
import { loadAnswers, loadCards, loadConcepts, loadInterview, loadReactions } from "@/lib/validation-data";
import type { ReactionInput } from "@/app/actions/validation";

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Uma entrevista: conversa, cartões de dor, combinações e registro. */
export default async function EntrevistaPage({ params, searchParams }: { params: Promise<{ id: string; interviewId: string }>; searchParams: SP }) {
  const { id, interviewId } = await params;
  const sp = await searchParams;
  const { supabase, segment } = await requireSegmentAccess(id);
  if (!/^[0-9a-f-]{36}$/i.test(interviewId)) notFound();
  const interview = await loadInterview(supabase, id, interviewId);
  if (!interview) notFound();
  const [allCards, allConcepts, answers, reactions] = await Promise.all([loadCards(supabase, id), loadConcepts(supabase, id), loadAnswers(supabase, [interviewId]), loadReactions(supabase, [interviewId])]);

  // Cartões e combinações desativados continuam aparecendo se esta entrevista já tem resposta ou reação neles
  const answered = new Set(answers.map((a) => a.cardId));
  const reacted = new Set(reactions.map((r) => r.conceptId));
  const cards = allCards.filter((c) => c.active || answered.has(c.id));
  const concepts = allConcepts.filter((c) => c.active || reacted.has(c.id));
  const reactionMap: Record<string, ReactionInput> = Object.fromEntries(reactions.map((r) => [r.conceptId, {
    makesSense: r.makesSense, buyMode: r.buyMode, buyer: r.buyer, barrier: r.barrier, missing: r.missing, preferredName: r.preferredName, ownName: r.ownName,
  }]));

  return (
    <div>
      <Flash ok={sp.ok} erro={sp.erro} />
      <InterviewRoom
        segmentName={segment.name} interview={interview}
        cards={cards.map((c) => ({ id: c.id, text: c.text, roles: c.roles, sources: c.sources }))} concepts={concepts}
        answers={answers.map(({ cardId, position, rank, comment }) => ({ cardId, position, rank, comment }))} reactions={reactionMap}
        backHref={`/segmento/${id}/validacao`}
      />
    </div>
  );
}
