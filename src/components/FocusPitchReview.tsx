"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { LeaderPitchForm } from "@/components/LeaderPitchForm";
import type { PitchValues } from "@/components/PitchForm";
import { PitchScorePanel, type Reevaluation } from "@/components/PitchScorePanel";
import { hasPitchContent, type PitchData } from "@/lib/book";
import { sanitizePitch } from "@/lib/pitch";
import { pitchFingerprint, type PitchScore } from "@/lib/pitch-score";

type Props = Omit<React.ComponentProps<typeof LeaderPitchForm>, "banner" | "onSaved"> & {
  notice: React.ReactNode;
  /** texto em vigor quando a tela abriu (o que o vendedor vê) */
  currentPitch: PitchData | null;
  initialScore: PitchScore | null;
  canReevaluate: boolean;
  exportHref: string;
};

/** Revisão do head: a ficha, a nota ao lado, o pedido de reavaliação pela IA e a exportação deste pitch. */
export function FocusPitchReview({ notice, currentPitch, initialScore, canReevaluate, exportHref, ...form }: Props) {
  const [score, setScore] = useState(initialScore);
  const [evaluation, setEvaluation] = useState<{ busy: boolean; error?: string; previousTotal?: number | null }>({ busy: false });
  const [hasContent, setHasContent] = useState(currentPitch != null);
  const savedPrint = useRef(pitchFingerprint(currentPitch)); // texto gravado agora
  const scoredPrint = useRef(initialScore && !initialScore.stale ? pitchFingerprint(currentPitch) : null); // texto da nota
  const saveFailed = useRef(false);
  const isStale = () => scoredPrint.current !== savedPrint.current;

  function onSaved(values: PitchValues, ok: boolean) {
    saveFailed.current = !ok;
    if (!ok) return;
    const next = sanitizePitch(values) as unknown as PitchData;
    const print = pitchFingerprint(next);
    if (print === savedPrint.current) return;
    savedPrint.current = print;
    setHasContent(hasPitchContent(next));
    setScore((s) => (s ? { ...s, stale: isStale() } : s));
    setEvaluation((e) => ({ busy: e.busy }));
  }

  async function reevaluate(saveNow: () => Promise<void>) {
    setEvaluation({ busy: true });
    try {
      // a IA avalia o que está gravado: grava antes o que ainda não foi
      await saveNow();
      if (saveFailed.current) { setEvaluation({ busy: false, error: "A última alteração não foi salva. Salve o texto antes de reavaliar." }); return; }
      const sent = savedPrint.current;
      const res = await fetch("/api/pitch-score", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ segmentId: form.segmentId, offerId: form.offerId }) });
      const data = (await res.json()) as { ok: boolean; error?: string; score?: PitchScore; previousTotal?: number | null; unchanged?: boolean };
      if (!data.ok || !data.score) { setEvaluation({ busy: false, error: data.error ?? "Não foi possível reavaliar." }); return; }
      scoredPrint.current = sent;
      // editado enquanto a avaliação rodava: a nota já chega como de texto anterior
      setScore({ ...data.score, stale: isStale() });
      setEvaluation({ busy: false, previousTotal: data.unchanged ? null : data.previousTotal });
    } catch {
      setEvaluation({ busy: false, error: "Sem resposta do sistema. Recarregue a página e tente de novo." });
    }
  }

  return (
    <LeaderPitchForm
      {...form}
      onSaved={onSaved}
      banner={(saveNow) => {
        const reevaluation: Reevaluation | undefined = canReevaluate && hasContent ? { ...evaluation, run: () => void reevaluate(saveNow) } : undefined;
        return (
          <div className="space-y-3">
            {notice}
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-sm" onClick={async () => { await saveNow(); window.location.assign(exportHref); }}>
                <Icon name="download" size={16} />Exportar este pitch (Excel)
              </button>
            </div>
            <PitchScorePanel score={score} reevaluation={reevaluation} />
            {reevaluation && score && !score.stale && (
              <p className="text-sm text-(--ink-3)">A IA avalia de novo quando o texto muda: altere o pitch e o botão “Reavaliar nota” aparece.</p>
            )}
          </div>
        );
      }}
    />
  );
}
