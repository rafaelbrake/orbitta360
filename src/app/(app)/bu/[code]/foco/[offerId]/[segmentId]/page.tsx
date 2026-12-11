import { notFound } from "next/navigation";
import { LeaderPitchForm } from "@/components/LeaderPitchForm";
import { PitchScorePanel } from "@/components/PitchScorePanel";
import { Notice } from "@/components/ui";
import { effectivePitch } from "@/lib/book";
import { loadBuFocus, type FocusPitch } from "@/lib/bu-focus";
import { loadOffers, requireBuAccess } from "@/lib/data";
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

  const banner = (
    <div className="space-y-3">
      <Notice tone="info" icon="edit">
        Este é o texto que o vendedor vê em <strong>{pitch.segmentName}</strong>. A alteração é salva sozinha e vale na hora.
        {!pitch.segmentVersion && pitch.buVersion ? " O texto original da BU fica guardado." : ""}
      </Notice>
      <PitchScorePanel score={pitch.score} />
    </div>
  );

  return (
    <LeaderPitchForm
      segmentId={pitch.segmentId} offerId={offer.id} offerName={offer.name} segmentName={pitch.segmentName} classLabel={null}
      initial={toPitchValues(current, offer)} readOnly={pitch.final || closed}
      readOnlyText={pitch.final ? "Somente leitura: a versão final do segmento está travada." : "Somente leitura: o período de preenchimento está fechado."}
      backHref={inFocus ? `/bu/${bu.code}/foco` : `/bu/${bu.code}/foco?aba=apoio`} backLabel={inFocus ? "Voltar aos pitches Foco" : "Voltar aos pitches de Apoio"} banner={banner}
    />
  );
}
