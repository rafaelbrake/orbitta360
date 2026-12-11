import { describe, expect, it } from "vitest";
import { activeHref, focusNavItems } from "../src/lib/nav";

describe("menu lateral", () => {
  it("quem tem uma BU ganha um item; quem tem várias, um por BU; sem BU, nenhum", () => {
    expect(focusNavItems(["ITS"])).toEqual([{ href: "/bu/ITS/foco", label: "Pitches Foco", icon: "edit" }]);
    expect(focusNavItems(["ITS", "CYB"]).map((i) => i.label)).toEqual(["Pitches Foco · ITS", "Pitches Foco · CYB"]);
    expect(focusNavItems([])).toEqual([]);
  });

  it("nos pitches Foco só o atalho fica marcado, e não também Minhas BUs", () => {
    const items = [{ href: "/bu" }, ...focusNavItems(["ITS"])];
    expect(activeHref("/bu/ITS/foco", items)).toBe("/bu/ITS/foco");
    expect(activeHref("/bu/ITS/foco/abc/def", items)).toBe("/bu/ITS/foco");
    expect(activeHref("/bu/ITS", items)).toBe("/bu");
    expect(activeHref("/bu/ITS/ofertas", items)).toBe("/bu");
  });

  it("respeita item exato e prefixo próprio", () => {
    const items = [{ href: "/admin", exact: true }, { href: "/consolidado/ranking", match: "/consolidado" }];
    expect(activeHref("/admin", items)).toBe("/admin");
    expect(activeHref("/admin/usuarios", items)).toBeNull();
    expect(activeHref("/consolidado/heatmap", items)).toBe("/consolidado/ranking");
  });
});
