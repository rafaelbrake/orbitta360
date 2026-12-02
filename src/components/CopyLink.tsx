"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";

/** Mostra o endereço completo da pesquisa e copia com um toque. `path` começa com "/"; o domínio é o da página aberta. */
export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => `${window.location.origin}${path}`;
  async function copy() {
    try { await navigator.clipboard.writeText(url()); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { window.prompt("Copie o link:", url()); }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-lg bg-(--calm-50,#f5f7f6) px-2.5 py-1.5 text-sm" title={path}>{path}</code>
      <button type="button" className="btn btn-sm" onClick={copy}><Icon name={copied ? "check_circle" : "content_copy"} size={14} />{copied ? "Copiado" : "Copiar link"}</button>
      <a href={path} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-ghost"><Icon name="visibility" size={14} />Abrir</a>
    </div>
  );
}
