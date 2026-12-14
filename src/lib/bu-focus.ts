import type { SupabaseClient } from "@supabase/supabase-js";
import { effectivePitch, type PitchData } from "@/lib/book";
import { scoreBand, scoreTotal, type PitchScore } from "@/lib/pitch-score";
import { toPitchScore, type PitchScoreRow } from "@/lib/pitch-score-hash";

/** Um pitch da BU (Foco ou Apoio): o texto que o vendedor vê naquele segmento e a nota dele. */
export interface FocusPitch {
  segmentId: string; offerId: string; offerName: string; segmentName: string;
  /** versão do segmento (`segment_pitches`), se existir */
  segmentVersion: PitchData | null;
  /** texto escrito pela BU (`pitches`) */
  buVersion: PitchData | null;
  score: PitchScore | null;
  /** a consolidação do segmento está travada */
  final: boolean;
}

export type FocusStatus = "sem" | "refazer" | "ajustar" | "alterado" | "sem_nota" | "pronto";
export const FOCUS_STATUS: Record<FocusStatus, { label: string; style: string }> = {
  sem: { label: "Sem pitch", style: "bg-red-100 text-red-800" },
  refazer: { label: "Refazer", style: "bg-red-100 text-red-800" },
  ajustar: { label: "Ajustar", style: "bg-(--accent-100) text-(--accent-800)" },
  sem_nota: { label: "Sem nota", style: "bg-(--brand-50) text-(--ink-2)" },
  alterado: { label: "Alterado depois da nota", style: "bg-amber-100 text-amber-900" },
  pronto: { label: "Pronto", style: "bg-(--brand) text-white" },
};

export function focusStatus(p: Pick<FocusPitch, "segmentVersion" | "buVersion" | "score">): FocusStatus {
  if (!effectivePitch(p.buVersion, p.segmentVersion).pitch) return "sem";
  if (!p.score) return "sem_nota";
  if (p.score.stale) return "alterado";
  return scoreBand(scoreTotal(p.score.levels), p.score.alerts);
}

/** Ordem de revisão: da maior para a menor nota. Sem nota (ou sem pitch) vem depois; o que já está pronto, por último. */
export function sortFocus(list: FocusPitch[]): FocusPitch[] {
  const order = Object.keys(FOCUS_STATUS) as FocusStatus[];
  const total = (p: FocusPitch) => (p.score ? scoreTotal(p.score.levels) : 0);
  const group = (p: FocusPitch) => (focusStatus(p) === "pronto" ? 2 : p.score ? 0 : 1);
  return [...list].sort((a, b) =>
    group(a) - group(b) || total(b) - total(a) || order.indexOf(focusStatus(a)) - order.indexOf(focusStatus(b)) || a.offerName.localeCompare(b.offerName, "pt-BR") || a.segmentName.localeCompare(b.segmentName, "pt-BR"));
}

/** Foco: o que foi priorizado nas rodadas. Apoio: só o que também tem classificação Alta ou Potencial. */
export type PitchList = "foco" | "apoio";
const LIST_RPC: Record<PitchList, string> = { foco: "bu_focus_pitches", apoio: "bu_support_pitches" };

export async function loadBuFocus(supabase: SupabaseClient, buId: string, segments: { id: string; name: string }[], list: PitchList = "foco"): Promise<{ pitches: FocusPitch[]; error: boolean }> {
  const focus = await supabase.rpc(LIST_RPC[list], { p_bu: buId });
  if (focus.error) return { pitches: [], error: true };
  const pairs = (focus.data ?? []) as { segment_id: string; offer_id: string; segment_final: boolean }[];
  if (!pairs.length) return { pitches: [], error: false };
  const ids = [...new Set(pairs.map((p) => p.offer_id))];
  const [offersR, buR, segR, scoreR] = await Promise.all([
    supabase.from("offers").select("id,name").in("id", ids),
    supabase.from("pitches").select("*").in("offer_id", ids),
    supabase.from("segment_pitches").select("*").in("offer_id", ids),
    supabase.from("pitch_scores").select("*").in("offer_id", ids),
  ]);
  const key = (s: string, o: string) => `${s}|${o}`;
  const index = <T,>(rows: unknown) => new Map(((rows ?? []) as (T & { segment_id: string; offer_id: string })[]).map((r) => [key(r.segment_id, r.offer_id), r as T]));
  const bu = index<PitchData>(buR.data), seg = index<PitchData>(segR.data), scores = index<PitchScoreRow>(scoreR.data);
  const names = new Map(((offersR.data ?? []) as { id: string; name: string }[]).map((o) => [o.id, o.name]));
  const pitches = pairs.flatMap((p) => {
    const segment = segments.find((s) => s.id === p.segment_id);
    const offerName = names.get(p.offer_id);
    if (!segment || !offerName) return [];
    const k = key(p.segment_id, p.offer_id);
    const segmentVersion = seg.get(k) ?? null, buVersion = bu.get(k) ?? null;
    return [{
      segmentId: p.segment_id, offerId: p.offer_id, offerName, segmentName: segment.name, segmentVersion, buVersion, final: p.segment_final,
      score: toPitchScore(scores.get(k), effectivePitch(buVersion, segmentVersion).pitch),
    }];
  });
  return { pitches: sortFocus(pitches), error: !!(offersR.error || segR.error) };
}

/** O que vai para o PDF: um pitch (oferta e segmento, de qualquer lista) ou a lista da aba inteira. */
export function selectPrintPitches(foco: FocusPitch[], apoio: FocusPitch[], q: { aba?: string; oferta?: string; segmento?: string }): { list: "Foco" | "Apoio"; single: boolean; pitches: FocusPitch[] } {
  if (q.oferta || q.segmento) {
    const same = (p: FocusPitch) => p.offerId === q.oferta && p.segmentId === q.segmento;
    const inFocus = foco.find(same);
    const found = inFocus ?? apoio.find(same);
    return { list: inFocus || !found ? "Foco" : "Apoio", single: true, pitches: found ? [found] : [] };
  }
  return q.aba === "apoio" ? { list: "Apoio", single: false, pitches: apoio } : { list: "Foco", single: false, pitches: foco };
}
