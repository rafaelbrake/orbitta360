"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { addInterviewCard, removeInterviewCard, saveBoard, saveInterview, saveReaction, setInterviewDone, type InterviewInput, type ReactionInput } from "@/app/actions/validation";
import { BlankCard } from "@/components/BlankCard";
import { CardBoard } from "@/components/CardBoard";
import { ConceptReaction, emptyReaction, isFilled } from "@/components/ConceptReaction";
import { Icon } from "@/components/Icon";
import { ReferralsPanel } from "@/components/ReferralsPanel";
import { SaveState, useSaveQueue } from "@/components/useSaveQueue";
import { boardToAnswers, buildBoard, planConversationConcepts, type AnswerRow, type Board } from "@/lib/validation";
import {
  CARDS_INSTRUCTION, CLOSING_QUESTIONS, CONCEPT_INTRO, CONCEPT_QUESTIONS, CONTEXT_QUESTIONS, DEEP_QUESTIONS, OPENING, OPEN_QUESTIONS, RULES,
} from "@/lib/validation-script";
import type { ConceptRow, InterviewRow, ReferralRow } from "@/lib/validation-data";
import type { BoardCard } from "@/components/CardBoard";

type Step = "conversa" | "cartoes" | "combinacoes" | "registro";
const STEPS: { key: Step; label: string }[] = [
  { key: "conversa", label: "Conversa" }, { key: "cartoes", label: "Cartões de dor" }, { key: "combinacoes", label: "Combinações" }, { key: "registro", label: "Registro" },
];
const brDate = (iso: string) => (iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(`${iso}T00:00:00Z`)) : "");

function Script({ title, intro, items, ordered = true }: { title: string; intro?: string; items?: readonly string[]; ordered?: boolean }) {
  const List = ordered ? "ol" : "ul";
  return (
    <section className="rounded-xl border border-(--line) bg-white p-4">
      <h4 className="eyebrow mb-1">{title}</h4>
      {intro && <p className="mb-2 text-sm italic text-(--ink-2)">{intro}</p>}
      {items && <List className={`m-0 grid gap-1 pl-5 text-sm ${ordered ? "list-decimal" : "list-disc"}`}>{items.map((q) => <li key={q}>{q}</li>)}</List>}
    </section>
  );
}

/**
 * A entrevista, do começo ao fim: conversa, cartões de dor (etapa 2), combinações (etapa 3) e registro.
 * Tudo é gravado sozinho. O "modo cliente" esconde roteiro e anotações para compartilhar a tela.
 */
export function InterviewRoom({ segmentName, interview, cards, blankCards, concepts, coverage, answers, reactions, referrals, backHref }: {
  segmentName: string; interview: InterviewRow; cards: BoardCard[]; blankCards: BoardCard[]; concepts: ConceptRow[]; coverage: Record<string, number>; referrals: ReferralRow[];
  answers: AnswerRow[]; reactions: Record<string, ReactionInput>; backHref: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("conversa");
  const [clientView, setClientView] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const [status, setStatus] = useState(interview.status);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  const [meta, setMeta] = useState<InterviewInput>({
    role: interview.role, orgType: interview.orgType, orgSize: interview.orgSize, heldOn: interview.heldOn,
    openNotes: interview.openNotes, quotes: interview.quotes, followUp: interview.followUp,
  });
  // Cartões em branco: dores que o cliente acrescentou nesta conversa; entram no painel como os demais
  const [added, setAdded] = useState<BoardCard[]>(blankCards);
  const allCards = useMemo(() => [...cards, ...added], [cards, added]);
  const [boardState, setBoardState] = useState<{ board: Board; comments: Record<string, string> }>(() => ({
    board: buildBoard([...cards, ...blankCards].map((c) => c.id), answers), comments: Object.fromEntries(answers.map((a) => [a.cardId, a.comment])),
  }));
  const [reacts, setReacts] = useState<Record<string, ReactionInput>>(reactions);
  const [activeConcept, setActiveConcept] = useState<string | null>(null);
  const [showExtra, setShowExtra] = useState(false);

  const persisted = useRef(reactions);
  const metaSave = useSaveQueue(meta, (v) => saveInterview(interview.id, v));
  const boardSave = useSaveQueue(boardState, (v) => saveBoard(interview.id, boardToAnswers(v.board, v.comments)));
  const reactSave = useSaveQueue(reacts, async (map) => {
    for (const [id, r] of Object.entries(map)) {
      if (persisted.current[id] === r) continue;
      const res = await saveReaction(interview.id, id, r);
      if (!res.ok) return res;
      persisted.current = { ...persisted.current, [id]: r };
    }
    return { ok: true as const, savedAt: new Date().toISOString() };
  });
  const dirty = metaSave.dirty || boardSave.dirty || reactSave.dirty;
  const busy = metaSave.busy || boardSave.busy || reactSave.busy;
  const error = metaSave.error ?? boardSave.error ?? reactSave.error;

  async function addBlank(text: string): Promise<string | null> {
    const r = await addInterviewCard(interview.id, text);
    if (!r.ok || !r.id) return r.ok ? "Não foi possível adicionar." : r.error;
    const card: BoardCard = { id: r.id, text: text.trim().slice(0, 400), roles: "", sources: "" };
    setAdded((l) => [...l, card]);
    setBoardState((st) => ({ ...st, board: { ...st.board, pending: [...st.board.pending, card.id] } }));
    return null;
  }

  async function removeBlank(id: string): Promise<string | null> {
    const r = await removeInterviewCard(interview.id, id);
    if (!r.ok) return r.error;
    setAdded((l) => l.filter((c) => c.id !== id));
    setBoardState((st) => {
      const gone = (ids: string[]) => ids.filter((x) => x !== id);
      return { ...st, board: { pending: gone(st.board.pending), acontece: gone(st.board.acontece), nao_acontece: gone(st.board.nao_acontece), nao_sei: gone(st.board.nao_sei) } };
    });
    return null;
  }

  // O que o cliente acrescentou não puxa combinações: o roteiro olha só os cartões do segmento
  const addedKey = added.map((c) => c.id).join(",");
  const planBoard = useMemo(() => {
    const own = new Set(addedKey ? addedKey.split(",") : []);
    return { ...boardState.board, acontece: boardState.board.acontece.filter((id) => !own.has(id)) };
  }, [boardState.board, addedKey]);

  // Roteiro enxuto: poucas combinações por conversa; o que já tem reação nunca sai dele
  const filledKey = concepts.filter((c) => isFilled(reacts[c.id])).map((c) => c.id).join(",");
  const plan = useMemo(
    () => planConversationConcepts(concepts, planBoard, coverage, new Set(filledKey ? filledKey.split(",") : [])),
    [concepts, planBoard, coverage, filledKey],
  );
  const ordered = useMemo(() => [...plan.main, ...plan.extra], [plan]);
  const current = ordered.find((c) => c.id === activeConcept) ?? ordered[0] ?? null;
  const currentIsExtra = !!current && plan.extra.some((c) => c.id === current.id);
  const placed = allCards.length - boardState.board.pending.length;
  const tested = concepts.filter((c) => isFilled(reacts[c.id])).length;
  const quotes = meta.quotes.split("\n").filter((l) => l.trim()).length;
  const topIds = boardState.board.acontece.slice(0, 2).map((id) => allCards.find((c) => c.id === id)?.text).filter(Boolean) as string[];

  async function finish(toDone: boolean) {
    setFinishing(true); setFinishError(null);
    try {
      if (dirty || busy) { setFinishError("Aguarde: ainda salvando as últimas mudanças."); return; }
      const r = await setInterviewDone(interview.id, toDone);
      if (!r.ok) { setFinishError(r.error); return; }
      setStatus(toDone ? "concluida" : "em_andamento");
      if (toDone) router.push(backHref);
      else router.refresh();
    } catch {
      setFinishError("Não foi possível concluir. Atualize a página e tente de novo.");
    } finally {
      setFinishing(false);
    }
  }

  const clientStep = step === "cartoes" || step === "combinacoes";
  const scriptOpen = !clientView && (showScript || step === "conversa" || step === "registro");

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href={backHref} className="inline-flex items-center gap-1 text-sm font-semibold text-(--brand) hover:underline"><Icon name="arrow_back" size={18} />Validação com clientes</Link>
        <h1 className="!text-2xl">Entrevista · {segmentName}</h1>
        {!clientView && <span className="text-sm text-(--ink-2)">{[meta.role || "cargo a informar", brDate(meta.heldOn)].filter(Boolean).join(" · ")}</span>}
        <span className={`badge ${status === "concluida" ? "bg-(--brand) text-white" : "bg-amber-100 text-amber-900"}`}>{status === "concluida" ? "Concluída" : "Em andamento"}</span>
        <span className="ml-auto"><SaveState dirty={dirty} busy={busy} error={error} /></span>
      </div>

      <nav aria-label="Etapas da entrevista" className="mb-4 flex flex-wrap items-center gap-2 border-b border-(--line) pb-3">
        {STEPS.map((s, i) => (
          <button key={s.key} type="button" aria-current={step === s.key ? "step" : undefined} onClick={() => setStep(s.key)}
            className={`btn ${step === s.key ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
            <span className="tabular-nums opacity-80">{i + 1}.</span> {s.label}
            {s.key === "cartoes" && <span className="tabular-nums opacity-80">({placed}/{allCards.length})</span>}
            {s.key === "combinacoes" && <span className="tabular-nums opacity-80">({tested}/{plan.main.length})</span>}
          </button>
        ))}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          {clientStep && (
            <button type="button" className="btn" aria-pressed={clientView} onClick={() => setClientView((v) => !v)}>
              <Icon name="visibility" size={16} />{clientView ? "Sair do modo cliente" : "Modo cliente (esconde anotações)"}
            </button>
          )}
          {!clientView && clientStep && <button type="button" className="btn" aria-pressed={showScript} onClick={() => setShowScript((v) => !v)}><Icon name="assignment" size={16} />Roteiro</button>}
        </span>
      </nav>

      <div className={scriptOpen && clientStep ? "grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]" : ""}>
        <div className="min-w-0">
          {step === "conversa" && (
            <div className="space-y-4">
              <section className="card">
                <h2 className="mb-3">Quem está sendo ouvido</h2>
                <p className="mb-3 text-sm text-(--ink-3)">Sem nome da pessoa nem da empresa: só o que ajuda a ler as respostas.</p>
                <div className="grid gap-3 md:grid-cols-4">
                  <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Cargo</span><input className="input w-full" value={meta.role} maxLength={120} onChange={(e) => setMeta({ ...meta, role: e.target.value })} placeholder="Ex.: Gerente de TI" /></label>
                  <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Tipo de instituição</span><input className="input w-full" value={meta.orgType} maxLength={120} onChange={(e) => setMeta({ ...meta, orgType: e.target.value })} placeholder="Ex.: Hospital" /></label>
                  <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Porte</span><input className="input w-full" value={meta.orgSize} maxLength={120} onChange={(e) => setMeta({ ...meta, orgSize: e.target.value })} placeholder="Ex.: 300 leitos" /></label>
                  <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Data</span><input type="date" className="input w-full" value={meta.heldOn} onChange={(e) => setMeta({ ...meta, heldOn: e.target.value })} /></label>
                </div>
                <p className="mt-3 text-sm text-(--ink-3)">Conduziu: {interview.conductor || "—"}</p>
              </section>
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3">
                  <Script title="Antes de começar" items={RULES} ordered={false} />
                  <Script title="Abertura (fale assim)" intro={OPENING} />
                  <Script title="Contexto do entrevistado" items={CONTEXT_QUESTIONS} />
                  <Script title="Conversa aberta, sem cartões" items={OPEN_QUESTIONS} />
                </div>
                <section className="card">
                  <h2 className="mb-1">Anotações da conversa</h2>
                  <p className="mb-2 text-sm text-(--ink-3)">Nas palavras do cliente. O que ele disser sobre os cartões entra no comentário de cada cartão.</p>
                  <textarea className="input min-h-72 w-full" value={meta.openNotes} maxLength={6000} onChange={(e) => setMeta({ ...meta, openNotes: e.target.value })} aria-label="Anotações da conversa" />
                </section>
              </div>
              <div className="flex justify-end"><button type="button" className="btn btn-primary" onClick={() => setStep("cartoes")}>Ir para os cartões<Icon name="arrow_forward" size={16} /></button></div>
            </div>
          )}

          {step === "cartoes" && (
            <div>
              <p className={`mb-3 ${clientView ? "text-xl" : "text-base"} text-(--ink)`}>
                Separe os cartões em três grupos: <b>acontece aqui</b>, <b>não acontece</b> e <b>não sei</b>. Depois ordene os que acontecem, <b>do que mais pesa para o que menos pesa</b>.
              </p>
              {cards.length === 0 ? (
                <p className="rounded-xl border border-dashed border-(--line-strong) p-6 text-(--ink-3)">Este segmento ainda não tem cartões de dor. Cadastre em “Cartões e combinações”.</p>
              ) : (
                <CardBoard cards={allCards} board={boardState.board} comments={boardState.comments} clientView={clientView}
                  onBoard={(board) => setBoardState((s) => ({ ...s, board }))} onComment={(id, text) => setBoardState((s) => ({ ...s, comments: { ...s.comments, [id]: text } }))} />
              )}
              <BlankCard added={added} clientView={clientView} onAdd={addBlank} onRemove={removeBlank} />
              {!clientView && <div className="mt-4 flex justify-end"><button type="button" className="btn btn-primary" onClick={() => setStep("combinacoes")}>Ir para as combinações<Icon name="arrow_forward" size={16} /></button></div>}
            </div>
          )}

          {step === "combinacoes" && (
            <div>
              {concepts.length === 0 || !current ? (
                <p className="rounded-xl border border-dashed border-(--line-strong) p-6 text-(--ink-3)">Este segmento ainda não tem combinações para testar. Cadastre em “Cartões e combinações”.</p>
              ) : (
                <>
                  {!clientView && (
                    <div className="mb-4 space-y-2">
                      <p className="text-sm text-(--ink-2)">
                        <b>Para esta conversa: {plan.main.length} combinações</b>, das dores que mais pesam para o cliente e das que ainda têm poucas reações.
                        {plan.extra.length > 0 && " As outras ficam como opcionais, para se sobrar tempo."}
                      </p>
                      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Combinações do roteiro">
                        {plan.main.map((c) => (
                          <button key={c.id} type="button" role="tab" aria-selected={current.id === c.id} onClick={() => setActiveConcept(c.id)}
                            className={`btn ${current.id === c.id ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
                            {c.suggested && <Icon name="star" size={14} />}{isFilled(reacts[c.id]) && <Icon name="check_circle" size={14} />}{c.title}
                          </button>
                        ))}
                        <span className="text-sm text-(--ink-3)"><Icon name="star" size={12} className="inline" /> sugerida pelos cartões do topo</span>
                      </div>
                      {plan.extra.length > 0 && (
                        <div>
                          <button type="button" className="btn btn-sm" aria-expanded={showExtra || currentIsExtra} onClick={() => setShowExtra((v) => !v)}>
                            <Icon name="keyboard_arrow_down" size={16} className={showExtra || currentIsExtra ? "rotate-180" : ""} />Mais {plan.extra.length} combinações (opcional)
                          </button>
                          {(showExtra || currentIsExtra) && (
                            <div className="mt-2 flex flex-wrap items-center gap-2" role="tablist" aria-label="Combinações opcionais">
                              {plan.extra.map((c) => (
                                <button key={c.id} type="button" role="tab" aria-selected={current.id === c.id} onClick={() => setActiveConcept(c.id)}
                                  className={`btn !border-dashed ${current.id === c.id ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
                                  {isFilled(reacts[c.id]) && <Icon name="check_circle" size={14} />}{c.title}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  <ConceptReaction key={current.id} concept={current} seed={`${interview.id}:${current.id}`} clientView={clientView}
                    value={reacts[current.id] ?? emptyReaction()} onChange={(r) => setReacts((m) => ({ ...m, [current.id]: r }))} />
                </>
              )}
              {!clientView && <div className="mt-4 flex justify-end"><button type="button" className="btn btn-primary" onClick={() => setStep("registro")}>Ir para o registro<Icon name="arrow_forward" size={16} /></button></div>}
            </div>
          )}

          {step === "registro" && (
            <div className="space-y-4">
              <div className="grid gap-4 lg:grid-cols-2">
                <section className="card space-y-3">
                  <h2>Registro, logo depois da conversa</h2>
                  <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Frases literais <span className="font-normal text-(--ink-3)">· uma por linha, pelo menos três ({quotes})</span></span>
                    <textarea className="input min-h-40 w-full" value={meta.quotes} maxLength={4000} onChange={(e) => setMeta({ ...meta, quotes: e.target.value })} /></label>
                  <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Retorno combinado e outras anotações</span>
                    <textarea className="input min-h-24 w-full" value={meta.followUp} maxLength={2000} onChange={(e) => setMeta({ ...meta, followUp: e.target.value })} /></label>
                </section>
                <section className="card space-y-2">
                  <h2>Resumo</h2>
                  <ul className="m-0 grid gap-1 pl-5 text-sm">
                    <li>{placed} de {allCards.length} cartões posicionados{added.length > 0 ? ` (${added.length} acrescentado${added.length === 1 ? "" : "s"} pelo cliente)` : ""}</li>
                    <li>{boardState.board.acontece.length} dores que acontecem{topIds.length ? ` — no topo: ${topIds.join(" · ")}` : ""}</li>
                    <li>{tested} de {plan.main.length} combinações do roteiro com reação{plan.extra.length > 0 ? ` (mais ${plan.extra.length} opcionais)` : ""}</li>
                    <li>{quotes} frases literais</li>
                  </ul>
                  <div className="pt-2">
                    {status === "concluida" ? (
                      <button type="button" className="btn" disabled={finishing} onClick={() => finish(false)}><Icon name="undo" size={16} />Reabrir entrevista</button>
                    ) : (
                      <button type="button" className="btn btn-primary" disabled={finishing} onClick={() => finish(true)}><Icon name="task_alt" size={18} />{finishing ? "Concluindo…" : "Concluir entrevista"}</button>
                    )}
                    {finishError && <p role="alert" className="mt-2 text-sm font-semibold text-(--danger)">{finishError}</p>}
                    {status === "concluida" && <p className="mt-2 text-sm text-(--ink-3)">Entrevistas concluídas entram na contagem e nos resultados.</p>}
                  </div>
                </section>
              </div>
              <ReferralsPanel interviewId={interview.id} initial={referrals} />
              <Script title="Para fechar a conversa" items={CLOSING_QUESTIONS} />
            </div>
          )}
        </div>

        {scriptOpen && clientStep && (
          <aside aria-label="Roteiro do condutor" className="space-y-3 xl:sticky xl:top-4 xl:self-start">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-(--accent-800)"><Icon name="info" size={16} />Só você vê. Use o modo cliente ao compartilhar a tela.</p>
            {step === "cartoes" && (
              <>
                <Script title="Como conduzir" intro={CARDS_INSTRUCTION} />
                <Script title="Aprofundar nos dois do topo" intro={topIds.length ? topIds.join(" · ") : "Posicione os cartões para ver quais são."} items={DEEP_QUESTIONS} />
              </>
            )}
            {step === "combinacoes" && (
              <>
                <Script title="Como abrir" intro={CONCEPT_INTRO} />
                <Script title="Perguntas para cada combinação" items={CONCEPT_QUESTIONS} />
                <p className="text-xs text-(--ink-3)">Sem marca e sem preço. A ordem dos nomes muda de uma entrevista para outra.</p>
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
