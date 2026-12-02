import type { CardInput, ConceptInput, ConceptOfferInput } from "@/app/actions/validation";
import { isOfferRole } from "@/lib/validation";

const text = (fd: FormData, k: string) => String(fd.get(k) ?? "");
/** Número inteiro de 0 a 9999 ou null (campo em branco ou inválido). */
const sortOf = (fd: FormData): number | null => {
  const raw = text(fd, "sort").trim();
  if (!/^\d{1,4}$/.test(raw)) return null;
  return Number(raw);
};
const idOf = (fd: FormData) => text(fd, "id") || null;

/** Lê o formulário de combinação. As ofertas chegam em listas paralelas (uma entrada por oferta, na ordem da tela). */
export function parseConceptForm(fd: FormData): { segmentId: string; id: string | null; input: ConceptInput } {
  const ids = fd.getAll("offer_id").map(String), roles = fd.getAll("offer_role").map(String), labels = fd.getAll("offer_label").map(String), blurbs = fd.getAll("offer_blurb").map(String);
  const offers: ConceptOfferInput[] = ids.map((offerId, i) => {
    const role = roles[i];
    return { offerId, role: isOfferRole(role) ? role : "complemento", label: labels[i] ?? "", blurb: blurbs[i] ?? "" };
  });
  return {
    segmentId: text(fd, "segment_id"), id: idOf(fd),
    input: {
      title: text(fd, "title"), cardId: text(fd, "card_id") || null, forWhom: text(fd, "for_whom"), problem: text(fd, "problem"), howPoints: text(fd, "how_points"), changes: text(fd, "changes"),
      names: text(fd, "names").split("\n").map((n) => n.trim()).filter(Boolean).slice(0, 4), active: fd.get("active") === "on", offers, sort: sortOf(fd),
    },
  };
}

export function parseCardForm(fd: FormData): { segmentId: string; id: string | null; input: CardInput } {
  return { segmentId: text(fd, "segment_id"), id: idOf(fd), input: { text: text(fd, "text"), roles: text(fd, "roles"), sources: text(fd, "sources"), active: fd.get("active") === "on", sort: sortOf(fd) } };
}
