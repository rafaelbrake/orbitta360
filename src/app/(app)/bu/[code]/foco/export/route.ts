import type { NextRequest } from "next/server";
import { loadBuFocus } from "@/lib/bu-focus";
import { addFocusCard, addFocusList } from "@/lib/bu-focus-export";
import { requireBuAccess } from "@/lib/data";
import { fileSlug, newWorkbook, toXlsxBuffer, XLSX_MIME } from "@/lib/exports";

/**
 * Excel dos pitches do head. ?aba=foco|apoio exporta a lista da aba; ?oferta=&segmento= exporta um pitch só.
 * O acesso é o mesmo da tela: head da BU ou Diretoria.
 */
export async function GET(request: NextRequest, ctx: { params: Promise<{ code: string }> }) {
  const { code } = await ctx.params;
  const { supabase, bu, config } = await requireBuAccess(code);
  const sp = request.nextUrl.searchParams;
  const offerId = sp.get("oferta"), segmentId = sp.get("segmento");
  const today = new Date().toISOString().slice(0, 10);
  const wb = newWorkbook();
  let name: string;

  if (offerId || segmentId) {
    const [foco, apoio] = await Promise.all([loadBuFocus(supabase, bu.id, config.segments, "foco"), loadBuFocus(supabase, bu.id, config.segments, "apoio")]);
    if (foco.error || apoio.error) return new Response("Não foi possível carregar o pitch. Tente de novo.", { status: 502 });
    const same = (p: { offerId: string; segmentId: string }) => p.offerId === offerId && p.segmentId === segmentId;
    const inFocus = foco.pitches.find(same);
    const pitch = inFocus ?? apoio.pitches.find(same);
    if (!pitch) return new Response("Pitch não encontrado nesta BU.", { status: 404 });
    addFocusCard(wb, pitch, inFocus ? "Foco" : "Apoio");
    name = `pitch-${fileSlug(pitch.offerName)}-${fileSlug(pitch.segmentName)}`;
  } else {
    const list = sp.get("aba") === "apoio" ? "apoio" : "foco";
    const { pitches, error } = await loadBuFocus(supabase, bu.id, config.segments, list);
    if (error) return new Response("Não foi possível carregar os pitches. Tente de novo.", { status: 502 });
    addFocusList(wb, pitches, list === "apoio" ? "Apoio" : "Foco");
    name = `pitches-${list}-${fileSlug(bu.code)}`;
  }

  return new Response(await toXlsxBuffer(wb), {
    headers: { "Content-Type": XLSX_MIME, "Content-Disposition": `attachment; filename="${name}-${today}.xlsx"`, "Cache-Control": "no-store" },
  });
}
