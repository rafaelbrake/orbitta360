"use client";

import { useState } from "react";
import { Icon } from "@/components/Icon";
import { POSITION_LABEL, TOP, moveCard, shiftCard, type Board, type Column } from "@/lib/validation";

export interface BoardCard { id: string; text: string; roles: string; sources: string }

const COLUMN_TITLE: Record<Column, string> = { pending: "Por posicionar", acontece: "Acontece aqui", nao_acontece: "Não acontece", nao_sei: "Não sei" };
const COLUMN_STYLE: Record<Exclude<Column, "pending">, string> = {
  acontece: "border-(--brand) bg-(--brand-50)", nao_acontece: "border-(--line-strong) bg-white", nao_sei: "border-(--accent) bg-(--accent-100)/40",
};

/**
 * Painel do cliente: cartões de dor para posicionar em "acontece aqui", "não acontece" e "não sei".
 * Em "acontece aqui" a ordem é a importância (o primeiro pesa mais). Arrastar funciona, e os botões fazem o mesmo (toque e teclado).
 */
export function CardBoard({ cards, board, comments, clientView, onBoard, onComment }: {
  cards: BoardCard[]; board: Board; comments: Record<string, string>; clientView: boolean;
  onBoard: (b: Board) => void; onComment: (cardId: string, text: string) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<Column | null>(null);
  const [openComment, setOpenComment] = useState<string | null>(null);
  const byId = new Map(cards.map((c) => [c.id, c]));

  function drop(col: Column, targetId?: string) {
    if (!dragId) return;
    let index: number | undefined;
    if (targetId) {
      index = board[col].indexOf(targetId);
      const from = board[col].indexOf(dragId);
      if (from !== -1 && from < index) index -= 1;
    }
    onBoard(moveCard(board, dragId, col, index));
    setDragId(null); setOver(null);
  }

  function renderCard(id: string, col: Column, i: number) {
    const card = byId.get(id);
    if (!card) return null;
    const rank = col === "acontece" ? i + 1 : null;
    const top = rank !== null && rank <= TOP;
    const others = (["acontece", "nao_acontece", "nao_sei"] as const).filter((c) => c !== col);
    return (
      <li key={id} draggable onDragStart={(e) => { setDragId(id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); }}
        onDragEnd={() => { setDragId(null); setOver(null); }}
        onDragOver={(e) => { if (dragId && dragId !== id) { e.preventDefault(); e.stopPropagation(); } }}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); if (dragId && dragId !== id) drop(col, id); }}
        className={`list-none rounded-xl border bg-white p-3 shadow-sm ${top ? "border-(--brand) ring-2 ring-(--brand)/30" : "border-(--line)"} ${dragId === id ? "opacity-40" : ""} cursor-grab active:cursor-grabbing`}
        aria-label={`Cartão: ${card.text}`}>
        <div className="flex items-start gap-2">
          {rank !== null && <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums ${top ? "bg-(--brand) text-white" : "bg-(--line) text-(--ink-2)"}`} title={top ? "Entre os que mais pesam" : `Posição ${rank}`}>{rank}</span>}
          <p className="text-lg leading-snug text-(--ink)">{card.text}</p>
        </div>
        {!clientView && (card.roles || card.sources) && (
          <p className="mt-1.5 text-xs text-(--ink-3)">{card.roles && <>Cargos: {card.roles}. </>}{card.sources && <>Pitches: {card.sources}</>}</p>
        )}
        {col === "pending" ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" className="btn !h-auto !min-h-11 !flex-col !gap-0.5 !py-1.5 !text-sm !font-semibold" onClick={() => onBoard(moveCard(board, id, "acontece"))}><Icon name="check_circle" size={20} />Acontece</button>
            <button type="button" className="btn !h-auto !min-h-11 !flex-col !gap-0.5 !py-1.5 !text-sm !font-semibold" onClick={() => onBoard(moveCard(board, id, "nao_acontece"))}><Icon name="block" size={20} />Não acontece</button>
            <button type="button" className="btn !h-auto !min-h-11 !flex-col !gap-0.5 !py-1.5 !text-sm !font-semibold" onClick={() => onBoard(moveCard(board, id, "nao_sei"))}><span aria-hidden className="text-xl leading-5">?</span>Não sei</button>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {col === "acontece" && (
              <>
                <button type="button" className="btn btn-sm btn-icon" aria-label="Subir: pesa mais" disabled={i === 0} onClick={() => onBoard(shiftCard(board, id, -1))}><Icon name="keyboard_arrow_down" size={18} className="rotate-180" /></button>
                <button type="button" className="btn btn-sm btn-icon" aria-label="Descer: pesa menos" disabled={i === board.acontece.length - 1} onClick={() => onBoard(shiftCard(board, id, 1))}><Icon name="keyboard_arrow_down" size={18} /></button>
              </>
            )}
            {others.map((c) => <button key={c} type="button" className="btn btn-sm" onClick={() => onBoard(moveCard(board, id, c))}>{c === "nao_sei" ? "Não sei" : POSITION_LABEL[c]}</button>)}
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onBoard(moveCard(board, id, "pending"))}><Icon name="undo" size={14} />Tirar</button>
            {!clientView && <button type="button" className="btn btn-sm btn-ghost ml-auto" aria-expanded={openComment === id} onClick={() => setOpenComment(openComment === id ? null : id)}><Icon name="edit" size={14} />{comments[id]?.trim() ? "Comentário ✓" : "Comentário"}</button>}
          </div>
        )}
        {!clientView && col !== "pending" && openComment === id && (
          <textarea className="input mt-2 min-h-16 w-full text-sm" maxLength={1000} value={comments[id] ?? ""} onChange={(e) => onComment(id, e.target.value)}
            placeholder="O que o cliente disse ao posicionar este cartão, nas palavras dele" aria-label="Comentário do cliente sobre este cartão" />
        )}
      </li>
    );
  }

  const columns: Column[] = ["acontece", "nao_acontece", "nao_sei"];
  const nothingLeft = board.pending.length === 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <section aria-label="Cartões por posicionar" onDragOver={(e) => { if (dragId) { e.preventDefault(); setOver("pending"); } }} onDragLeave={() => setOver(null)} onDrop={(e) => { e.preventDefault(); drop("pending"); }}
        className={`rounded-2xl border-2 border-dashed p-3 lg:sticky lg:top-2 lg:max-h-[calc(100vh-1rem)] lg:self-start lg:overflow-y-auto ${over === "pending" ? "border-(--brand) bg-(--brand-50)" : "border-(--line-strong)"}`}>
        <h3 className="mb-2 text-lg font-semibold text-(--forest)">{COLUMN_TITLE.pending} <span className="tabular-nums text-(--ink-3)">({board.pending.length})</span></h3>
        {nothingLeft ? (
          <p className="flex items-center gap-2 py-6 text-(--brand-800)"><Icon name="check_circle" size={20} />Todos os cartões foram posicionados.</p>
        ) : (
          <ul className="m-0 grid gap-2 p-0">{board.pending.map((id, i) => renderCard(id, "pending", i))}</ul>
        )}
      </section>

      <div className="grid gap-3 xl:grid-cols-3">
        {columns.map((col) => (
          <section key={col} aria-label={COLUMN_TITLE[col]} onDragOver={(e) => { if (dragId) { e.preventDefault(); setOver(col); } }} onDragLeave={() => setOver((o) => (o === col ? null : o))} onDrop={(e) => { e.preventDefault(); drop(col); }}
            className={`min-h-48 rounded-2xl border-2 p-3 ${COLUMN_STYLE[col as Exclude<Column, "pending">]} ${over === col ? "ring-4 ring-(--brand)/30" : ""}`}>
            <h3 className="text-lg font-semibold text-(--forest)">{COLUMN_TITLE[col]} <span className="tabular-nums text-(--ink-3)">({board[col].length})</span></h3>
            {col === "acontece" && <p className="mb-2 text-sm text-(--ink-2)">Do que mais pesa (1) para o que menos pesa. Os {TOP} primeiros ficam em destaque.</p>}
            {board[col].length === 0 && <p className="py-4 text-sm text-(--ink-3)">{col === "acontece" ? "Arraste um cartão para cá ou use o botão do cartão." : "Nenhum cartão aqui."}</p>}
            <ol className="m-0 grid gap-2 p-0">{board[col].map((id, i) => renderCard(id, col, i))}</ol>
          </section>
        ))}
      </div>
      <span className="sr-only" aria-live="polite">{cards.length - board.pending.length} de {cards.length} cartões posicionados</span>
    </div>
  );
}
