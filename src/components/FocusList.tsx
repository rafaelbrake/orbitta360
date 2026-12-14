import Link from "next/link";
import { Icon } from "@/components/Icon";
import { ClassBadge } from "@/components/ui";
import { FOCUS_STATUS, focusStatus, type FocusPitch } from "@/lib/bu-focus";
import { scoreTotal } from "@/lib/pitch-score";
import type { Band } from "@/lib/scoring";

/** O que fazer primeiro neste pitch, em uma linha. */
function nextStep(p: FocusPitch): string {
  const status = focusStatus(p);
  if (status === "sem") return "Escrever o pitch.";
  if (status === "alterado") return "Texto alterado. A nota abaixo é a do texto anterior.";
  if (!p.score) return "Ainda sem avaliação.";
  const alerts = p.score.alerts.length;
  if (status === "ajustar" && scoreTotal(p.score.levels) >= 80 && alerts) return alerts === 1 ? "Resolver 1 alerta para ficar pronto." : `Resolver ${alerts} alertas para ficar pronto.`;
  return status === "pronto" ? "" : (p.score.improvements[0] ?? "");
}

export function FocusList({ code, pitches, bands, listName = "Foco" }: { code: string; pitches: FocusPitch[]; bands: Band[]; listName?: "Foco" | "Apoio" }) {
  const done = pitches.filter((p) => focusStatus(p) === "pronto").length;
  const changed = pitches.filter((p) => focusStatus(p) === "alterado").length;
  const todo = pitches.length - done - changed;
  return (
    <div className="space-y-3">
      <p className="text-sm text-(--ink-2)">
        <strong>{pitches.length}</strong> {pitches.length === 1 ? "pitch" : "pitches"} em {listName} · <strong>{todo}</strong> a revisar · <strong>{changed}</strong> já {changed === 1 ? "alterado" : "alterados"} · <strong>{done}</strong> {done === 1 ? "pronto" : "prontos"}
      </p>
      <p className="text-sm text-(--ink-3)">Revise de cima para baixo: primeiro as ofertas com a maior nota e, no empate, o pior pitch. Os prontos ficam no fim.</p>
      <ul className="space-y-2">
        {pitches.map((p) => {
          const status = focusStatus(p);
          const step = nextStep(p);
          return (
            <li key={`${p.segmentId}:${p.offerId}`}>
              <Link href={`/bu/${code}/foco/${p.offerId}/${p.segmentId}`} className="card card-interactive flex flex-wrap items-center gap-x-4 gap-y-2 !p-4">
                <span className="w-16 text-center">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-(--ink-3)">Oferta</span>
                  <span className="block text-2xl font-semibold tabular-nums text-(--forest)">{p.offerScore ?? "–"}</span>
                </span>
                <span className="w-12 text-center">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-(--ink-3)">Pitch</span>
                  <span className="block text-2xl tabular-nums text-(--ink-2)">{p.score ? scoreTotal(p.score.levels) : "–"}</span>
                </span>
                <span className="min-w-0 flex-1 basis-60">
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-(--forest)">{p.offerName}<ClassBadge code={p.offerClass} label={bands.find((b) => b.code === p.offerClass)?.label} /></span>
                  <span className="block text-sm text-(--ink-3)">{p.segmentName}{p.final ? " · versão final travada" : ""}</span>
                  {step && <span className="mt-1 block text-sm text-(--ink-2)">{step}</span>}
                </span>
                <span className={`badge ${FOCUS_STATUS[status].style}`}>{FOCUS_STATUS[status].label}</span>
                <Icon name="arrow_forward" size={18} className="text-(--ink-3)" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
