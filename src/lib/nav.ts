/** Regras do menu lateral. */
export interface NavTarget { href: string; /** prefixo que marca o item como ativo */ match?: string; exact?: boolean }

const prefixOf = (item: NavTarget) => item.match ?? item.href;
const matches = (pathname: string, item: NavTarget) =>
  item.exact ? pathname === item.href : pathname === prefixOf(item) || pathname.startsWith(prefixOf(item) + "/");

/** Só um item fica marcado: quando mais de um serve para o endereço, vale o mais específico. */
export function activeHref(pathname: string, items: NavTarget[]): string | null {
  return items.filter((i) => matches(pathname, i)).sort((a, b) => prefixOf(b).length - prefixOf(a).length)[0]?.href ?? null;
}

/** Atalho do head para revisar os pitches Foco: um item, ou um por BU para quem cuida de mais de uma. */
export function focusNavItems(codes: string[]): { href: string; label: string; icon: "edit" }[] {
  return codes.map((code) => ({ href: `/bu/${code}/foco`, label: codes.length > 1 ? `Pitches Foco · ${code}` : "Pitches Foco", icon: "edit" }));
}
