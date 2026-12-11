"use client";

import { saveLeaderPitch } from "@/app/actions/segment";
import { PitchForm, type PitchValues } from "@/components/PitchForm";

/** Pitch do book: grava a versão do segmento, pelo líder ou pelo head da BU (o texto original da BU fica guardado). */
export function LeaderPitchForm({ segmentId, offerId, offerName, segmentName, classLabel, initial, readOnly, backHref, banner, backLabel = "Voltar ao segmento", readOnlyText }: {
  segmentId: string; offerId: string; offerName: string; segmentName: string; classLabel: string | null; initial: PitchValues; readOnly: boolean; backHref: string; banner?: React.ReactNode; backLabel?: string; readOnlyText?: string;
}) {
  return (
    <PitchForm
      key={`${segmentId}:${offerId}`} mode="lider" offerId={offerId} segmentId={segmentId} offerName={offerName} segmentName={segmentName} classLabel={classLabel}
      initial={initial} prefilled={false} readOnly={readOnly} backHref={backHref} backLabel={backLabel} banner={banner} readOnlyText={readOnlyText}
      save={(values) => saveLeaderPitch({ segmentId, offerId, values })}
    />
  );
}
