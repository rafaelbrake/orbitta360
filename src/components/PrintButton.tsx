"use client";

import { useEffect } from "react";
import { Icon } from "@/components/Icon";

/** Abre a caixa de impressão do navegador; lá é só escolher "Salvar como PDF". Com `auto`, já abre ao carregar. */
export function PrintButton({ auto = false }: { auto?: boolean }) {
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => window.print(), 400);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <button type="button" className="btn btn-primary" onClick={() => window.print()}>
      <Icon name="download" size={18} />Imprimir / Salvar como PDF
    </button>
  );
}
