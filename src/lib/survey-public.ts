import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { optionLines } from "@/lib/validation";

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");

/** O que a pessoa que responde pode ver de um cartão: só o texto (cargos e fontes são internos). */
export interface PublicCard { id: string; text: string }
export interface PublicConcept { id: string; cardId: string | null; sort: number; title: string; forWhom: string; problem: string; howPoints: string; changes: string; names: string[] }
export interface PublicSurvey {
  id: string; token: string; label: string; intro: string; segmentId: string; segmentName: string;
  orgTypes: string[]; orgSizes: string[]; askRegion: boolean; cards: PublicCard[]; concepts: PublicConcept[];
  /** quantas reações cada combinação já tem no segmento: o roteiro curto da pesquisa puxa as menos vistas */
  coverage: Record<string, number>;
}

export const isToken = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{32}$/.test(v);

/** Campanha pelo token do link, com os cartões e as combinações ativos do segmento. Só para a página pública (service role). */
export async function loadPublicSurvey(token: string): Promise<{ state: "ok"; survey: PublicSurvey } | { state: "closed" | "missing" }> {
  if (!isToken(token)) return { state: "missing" };
  const db = createAdminClient();
  const { data: s } = await db.from("validation_surveys").select("id,token,label,intro,org_types,org_sizes,ask_region,status,segment_id").eq("token", token).maybeSingle();
  if (!s) return { state: "missing" };
  if (s.status !== "aberta") return { state: "closed" };
  const segmentId = s.segment_id as string;
  const [seg, cards, concepts, cover] = await Promise.all([
    db.from("segments").select("name").eq("id", segmentId).maybeSingle(),
    db.from("validation_cards").select("id,text").eq("segment_id", segmentId).eq("active", true).order("sort").order("created_at"),
    db.from("validation_concepts").select("id,card_id,sort,title,for_whom,problem,how_points,changes,names").eq("segment_id", segmentId).eq("active", true).order("sort").order("created_at"),
    db.rpc("validation_concept_coverage", { p_segment: segmentId }),
  ]);
  return {
    state: "ok",
    survey: {
      id: s.id as string, token, label: str(s.label), intro: str(s.intro), segmentId, segmentName: str((seg.data as Row | null)?.name),
      orgTypes: optionLines(str(s.org_types)), orgSizes: optionLines(str(s.org_sizes)), askRegion: s.ask_region !== false,
      coverage: Object.fromEntries(((cover.data ?? []) as Row[]).map((r) => [r.concept_id as string, Number(r.reactions)])),
      cards: ((cards.data ?? []) as Row[]).map((c) => ({ id: c.id as string, text: str(c.text) })),
      concepts: ((concepts.data ?? []) as Row[]).map((c) => ({
        id: c.id as string, cardId: (c.card_id as string | null) ?? null, sort: Number(c.sort), title: str(c.title), forWhom: str(c.for_whom), problem: str(c.problem),
        howPoints: str(c.how_points), changes: str(c.changes), names: Array.isArray(c.names) ? (c.names as string[]) : [],
      })),
    },
  };
}
