import { notFound } from "next/navigation";
import { FocusPitchReview } from "@/components/FocusPitchReview";
import { Notice } from "@/components/ui";
import { effectivePitch } from "@/lib/book";
import { loadBuFocus, type FocusPitch } from "@/lib/bu-focus";
import { loadOffers, requireBuAccess } from "@/lib/data";
import { PITCH_EVALUATOR_ENABLED } from "@/lib/features";
import { toPitchValues } from "@/lib/pitch-values";

/** Revisão de um pitch (Foco ou Apoio) pelo head: edita a versão do segmento (a do book), com a nota ao lado. */
export default async function FocusPitchPage({ params }: { params: Promise<{ code: string; offerId: string; segmentId: string }> }) {
  const { code, offerId, segmentId } = await params;
  const { supabase, profile, bu, config } = await requireBuAccess(code);
  const [foco, apoio, offers] = await Promise.all([loadBuFocus(supabase, bu.id, config.segments, "foco"), loadBuFocus(supabase, bu.id, config.segments, "apoio"), loadOffers(supabase, bu.id)]);
  const same = (p: FocusPitch) => p.offerId === offerId && p.segmentId === segmentId;
  const inFocus = foco.pitches.find(same);
  const pitch = inFocus ?? apoio.pitches.find(same);
  const offer = offers.find((o) => o.id === offerId);
  if (!pitch || !offer) notFound();
  const closed = profile.role === "head" && !config.settings.period_open;
  const current = effectivePitch(pitch.buVersion, pitch.segmentVersion).pitch;

  const classLabel = config.bands.find((b) => b.code === pitch.offerClass)?.label ?? null;

  const notice = (
    <Notice tone="info" icon="edit">
      Este é o texto que o vendedor vê em <strong>{pitch.segmentName}</strong>. A alteração é salva sozinha e vale na hora.
      {!pitch.segmentVersion && pitch.buVersion ? " O texto original da BU fica guardado." : ""}
      {pitch.offerScore != null && <span className="mt-1 block">Nota da oferta neste segmento: <strong>{pitch.offerScore}</strong>{classLabel ? ` (${classLabel})` : ""}.</span>}
    </Notice>
  );

  return (
    <FocusPitchReview
      segmentId={pitch.segmentId} offerId={offer.id} offerName={offer.name} segmentName={pitch.segmentName} classLabel={null}
      initial={toPitchValues(current, offer)} readOnly={pitch.final || closed}
      readOnlyText={pitch.final ? "Somente leitura: a versão final do segmento está travada." : "Somente leitura: o período de preenchimento está fechado."}
      backHref={inFocus ? `/bu/${bu.code}/foco` : `/bu/${bu.code}/foco?aba=apoio`} backLabel={inFocus ? "Voltar aos pitches Foco" : "Voltar aos pitches de Apoio"}
      notice={notice} currentPitch={current} initialScore={pitch.score} canReevaluate={PITCH_EVALUATOR_ENABLED}
      exportHref={`/imprimir/pitches/${bu.code}?oferta=${offer.id}&segmento=${pitch.segmentId}`}
    />
  );
}
