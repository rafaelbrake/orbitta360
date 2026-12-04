"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import type { BoardCard } from "@/components/CardBoard";

/**
 * O último cartão do painel, "em branco": pergunta se faltou alguma dor. O que o cliente citar vira um cartão novo,
 * que ele posiciona e ordena como os outros. Os cartões acrescentados ficam listados aqui, para corrigir um engano.
 */
export function BlankCard({ added, clientView, onAdd, onRemove }: {
  added: BoardCard[]; clientView: boolean; onAdd: (text: string) => Promise<string | null>; onRemove: (id: string) => Promise<string | null>;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (busy || !text.trim()) return;
    setBusy(true); setError(null);
    const err = await onAdd(text).catch(() => "Sem conexão. Tente de novo.");
    if (err) setError(err); else setText("");
    setBusy(false);
  }

  async function remove(id: string) {
    setBusy(true); setError(null);
    const err = await onRemove(id).catch(() => "Sem conexão. Tente de novo.");
    if (err) setError(err);
    setBusy(false);
  }

  return (
    <section aria-label="Cartão em branco" className="mt-4 rounded-2xl border-2 border-dashed border-(--line-strong) bg-white p-4">
      <h3 className="text-lg font-semibold text-(--forest)">Em branco</h3>
      <p className={`${clientView ? "text-lg" : "text-sm"} mb-2 text-(--ink-2)`}>Faltou alguma dor? Algo que pesa aí e não estava nos cartões.</p>
      <div className="flex flex-wrap items-start gap-2">
        <textarea className="input min-h-16 min-w-64 flex-1 !text-base" maxLength={400} value={text} onChange={(e) => setText(e.target.value)} aria-label="Dor que faltou, nas palavras do cliente"
          placeholder={clientView ? "" : "A dor, nas palavras do cliente"} />
        <button type="button" className="btn btn-primary" disabled={busy || !text.trim()} onClick={add}><Icon name="add" size={16} />Adicionar cartão</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-semibold text-(--danger)">{error}</p>}
      {added.length > 0 && (
        <ul className="m-0 mt-3 grid gap-1.5 pl-0 text-sm">
          {added.map((c) => (
            <li key={c.id} className="flex list-none items-start gap-2 rounded-lg bg-(--brand-50) px-3 py-1.5">
              <span className="flex-1">{c.text}</span>
              <button type="button" className="btn btn-sm btn-ghost" disabled={busy} aria-label={`Remover o cartão: ${c.text}`} onClick={() => remove(c.id)}><Icon name="delete" size={14} />Remover</button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-(--ink-3)">O novo cartão aparece em “Por posicionar”. Depois da entrevista, o líder decide se ele passa a fazer parte dos cartões do segmento.</p>
    </section>
  );
}
