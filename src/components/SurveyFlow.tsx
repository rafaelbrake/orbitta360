"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  finishSurvey, resumeSurvey, saveSurveyAnswers, saveSurveyReaction, startSurvey, type SurveyProfileInput, type SurveyProgress, type SurveyReactionInput,
} from "@/app/actions/survey";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";
import { MultiChoice } from "@/components/MultiChoice";
import { SaveState, useSaveQueue } from "@/components/useSaveQueue";
import type { PublicSurvey } from "@/lib/survey-public";
import {
  BUDGET_SOURCES, BUDGET_SOURCE_LABEL, BUY_MODES, CONVERSATION_COMBOS, BUY_MODE_LABEL, MAKES_SENSE, MAKES_SENSE_LABEL, POSITIONS, POSITION_LABEL, PRICING_MODELS, PRICING_MODEL_LABEL, TOP, UFS, offerDetailOpen, planConversationConcepts, seededOrder, splitLines,
  surveyAnswers, surveyBoardFrom, surveyStateFrom,
  type BudgetSource, type BuyMode, type MakesSense, type Position, type PricingModel,
} from "@/lib/validation";

const NO_NAME = "Nenhum destes";
const store = {
  get: (k: string) => { try { return window.localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { window.localStorage.setItem(k, v); } catch { /* sem armazenamento: segue sem retomar */ } },
  del: (k: string) => { try { window.localStorage.removeItem(k); } catch { /* idem */ } },
};
/** Volta ao começo da tela ao trocar de pergunta (no celular a página fica longa). */
const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
const emptyReaction = (): SurveyReactionInput => ({ makesSense: null, buyMode: null, preferredName: "", ownName: "", missing: "", pricingModels: [], budgetSources: [], accelerator: "" });
const reactionFilled = (r: SurveyReactionInput | undefined) => !!r && (r.makesSense !== null || r.buyMode !== null || !!r.preferredName || !!r.ownName.trim() || !!r.missing.trim() || r.pricingModels.length > 0 || r.budgetSources.length > 0 || !!r.accelerator.trim());
const POSITION_ICON: Record<Position, "check_circle" | "close" | "schedule"> = { acontece: "check_circle", nao_acontece: "close", nao_sei: "schedule" };

function Choice<T extends string>({ label, options, value, onPick }: { label: string; options: readonly { key: T; label: string }[]; value: T | null; onPick: (k: T | null) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.key} type="button" role="radio" aria-checked={value === o.key} onClick={() => onPick(value === o.key ? null : o.key)}
          className={`btn !min-h-12 !px-5 !text-base !font-semibold ${value === o.key ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
          {value === o.key && <Icon name="check_circle" size={18} />}{o.label}
        </button>
      ))}
    </div>
  );
}

function Shell({ label, segmentName, children }: { label?: string; segmentName?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-(--calm-50,#f5f7f6)">
      <header className="bg-(--forest) px-4 py-4">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Logo variant="negativo" className="h-8" />
          {(label || segmentName) && <p className="min-w-0 flex-1 truncate text-right text-sm text-(--calm)">{segmentName}{segmentName && label ? " · " : ""}{label}</p>}
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6 pb-16">{children}</main>
    </div>
  );
}

/** Pesquisa pública: perfil, dores (uma por vez), as que mais pesam, poucas combinações (as ligadas às suas dores e as menos vistas; as outras são opcionais) e envio. */
export function SurveyFlow({ survey }: { survey: PublicSurvey }) {
  const key = `orbitta360.pesquisa.${survey.token}`;
  const [phase, setPhase] = useState<"boot" | "intro" | "perfil" | "run" | "done">("boot");
  const [responseId, setResponseId] = useState<string | null>(null);
  const [progress, setProgress] = useState<SurveyProgress | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const raw = store.get(key);
      let saved: { id?: string; done?: boolean } = {};
      try { saved = raw ? JSON.parse(raw) : {}; } catch { saved = {}; }
      if (saved.done) { if (alive) setPhase("done"); return; }
      if (saved.id) {
        const r = await resumeSurvey(survey.token, saved.id).catch(() => null);
        if (r?.ok && alive) { setResponseId(saved.id); setProgress({ answers: r.answers, reactions: r.reactions }); setPhase("run"); return; }
        store.del(key);
      }
      if (alive) setPhase("intro");
    })();
    return () => { alive = false; };
  }, [key, survey.token]);

  if (phase === "boot") return <Shell segmentName={survey.segmentName}><p className="py-10 text-center text-(--ink-3)">Carregando…</p></Shell>;

  if (phase === "done") {
    return (
      <Shell segmentName={survey.segmentName}>
        <div className="card text-center">
          <Icon name="check_circle" size={44} className="mx-auto text-(--brand)" />
          <h1 className="mt-3 text-2xl">Obrigado pela sua contribuição</h1>
          <p className="mt-2 text-(--ink-2)">Suas respostas foram enviadas. Elas ajudam a Selbetti a ajustar o que oferece ao seu setor.</p>
          <button type="button" className="btn mt-5" onClick={() => { store.del(key); setResponseId(null); setProgress(null); setPhase("intro"); }}>Outra pessoa vai responder neste aparelho</button>
        </div>
      </Shell>
    );
  }

  if (phase === "intro") {
    const minutes = Math.max(5, Math.round(survey.cards.length * 0.4 + Math.min(survey.concepts.length, CONVERSATION_COMBOS) * 1.2));
    return (
      <Shell segmentName={survey.segmentName}>
        <div className="card">
          <p className="eyebrow">Pesquisa · {survey.segmentName}</p>
          <h1 className="mt-1 text-3xl">Ajude-nos a entender o que pesa no seu dia a dia</h1>
          {survey.intro && <p className="mt-3 whitespace-pre-line text-lg text-(--ink-2)">{survey.intro}</p>}
          <ul className="m-0 mt-4 grid gap-2 pl-0 text-base">
            <li className="flex gap-2"><Icon name="schedule" size={20} className="mt-0.5 shrink-0 text-(--brand)" />Cerca de {minutes} minutos. Você escolhe até onde ir: pode enviar quando quiser.</li>
            <li className="flex gap-2"><Icon name="check_circle" size={20} className="mt-0.5 shrink-0 text-(--brand)" />Primeiro, situações que podem acontecer na sua instituição. Depois, ideias de soluções para opinar.</li>
            <li className="flex gap-2"><Icon name="visibility" size={20} className="mt-0.5 shrink-0 text-(--brand)" />Não pedimos nome, e-mail nem nome da instituição. As respostas são analisadas em conjunto.</li>
          </ul>
          <button type="button" className="btn btn-primary mt-6 !min-h-12 !px-6 !text-lg" onClick={() => setPhase("perfil")}>Começar<Icon name="arrow_forward" size={20} /></button>
        </div>
      </Shell>
    );
  }

  if (phase === "perfil" || !responseId) {
    return <Shell segmentName={survey.segmentName}><Profile survey={survey} onStarted={(id) => { store.set(key, JSON.stringify({ id })); setResponseId(id); setProgress({ answers: [], reactions: {} }); setPhase("run"); }} /></Shell>;
  }

  return (
    <Shell segmentName={survey.segmentName}>
      <Run survey={survey} id={responseId} initial={progress ?? { answers: [], reactions: {} }} onDone={() => { store.set(key, JSON.stringify({ done: true })); setPhase("done"); }} />
    </Shell>
  );
}

function Profile({ survey, onStarted }: { survey: PublicSurvey; onStarted: (id: string) => void }) {
  const [p, setP] = useState<SurveyProfileInput>({ role: "", orgType: "", orgSize: "", region: "" });
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<SurveyProfileInput>) => setP((v) => ({ ...v, ...patch }));
  const ready = p.role.trim().length >= 2 && (!survey.orgTypes.length || p.orgType) && (!survey.orgSizes.length || p.orgSize);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const r = await startSurvey(survey.token, p, trap);
      if (r.ok) onStarted(r.id); else setError(r.error);
    } catch { setError("Sem conexão. Tente de novo."); }
    setBusy(false);
  }

  const select = (id: string, label: string, value: string, options: readonly string[], onChange: (v: string) => void, required: boolean) => (
    <div><label htmlFor={id} className="label">{label}{!required && <span className="font-normal text-(--ink-3)"> (opcional)</span>}</label>
      <select id={id} className="input !min-h-12 w-full !text-base" value={value} onChange={(e) => onChange(e.target.value)} required={required}>
        <option value="">Escolha…</option>{options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select></div>
  );

  return (
    <form onSubmit={submit} className="card space-y-4">
      <div><p className="eyebrow">Sobre você</p><h2 className="mt-1 text-2xl">Para cruzar as respostas, precisamos de poucos dados</h2></div>
      <div><label htmlFor="role" className="label">Seu cargo ou função</label>
        <input id="role" className="input !min-h-12 w-full !text-base" value={p.role} maxLength={120} onChange={(e) => set({ role: e.target.value })} placeholder="Ex.: Gerente de TI, Diretor clínico" required /></div>
      {survey.orgTypes.length > 0 && select("orgType", "Tipo de instituição", p.orgType, survey.orgTypes, (v) => set({ orgType: v }), true)}
      {survey.orgSizes.length > 0 && select("orgSize", "Porte da instituição", p.orgSize, survey.orgSizes, (v) => set({ orgSize: v }), true)}
      {survey.askRegion && select("region", "Estado", p.region, UFS, (v) => set({ region: v }), false)}
      {/* campo-armadilha: pessoas não veem nem preenchem; robôs sim */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Site<input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label></div>
      {error && <p role="alert" className="text-sm font-semibold text-(--danger)">{error}</p>}
      <button type="submit" className="btn btn-primary !min-h-12 !px-6 !text-lg" disabled={!ready || busy}>{busy ? "Abrindo…" : "Continuar"}<Icon name="arrow_forward" size={20} /></button>
    </form>
  );
}

type Stage = "dores" | "prioridade" | "jogadas" | "fecho";

function Run({ survey, id, initial, onDone }: { survey: PublicSurvey; id: string; initial: SurveyProgress; onDone: () => void }) {
  const { cards, concepts } = survey;
  const start = useMemo(() => surveyStateFrom(initial.answers), [initial]);
  const [board, setBoard] = useState(start);
  const [reacts, setReacts] = useState<Record<string, SurveyReactionInput>>(initial.reactions);
  const firstOpen = cards.findIndex((c) => !start.positions[c.id]);
  const [stage, setStage] = useState<Stage>(() => {
    if (firstOpen >= 0) return "dores";
    if (Object.keys(initial.reactions).length) return "jogadas";
    return Object.values(start.positions).filter((p) => p === "acontece").length >= 2 && !start.picks.length ? "prioridade" : "jogadas";
  });
  const [cardIdx, setCardIdx] = useState(Math.max(0, firstOpen));
  // Roteiro curto: as ideias ligadas ao que pesa para quem responde e as menos vistas até agora; as outras ficam como opcionais
  const cardIds = useMemo(() => cards.map((c) => c.id), [cards]);
  const makePlan = (positions: Record<string, Position>, picks: string[], filled: ReadonlySet<string>) => {
    const p = planConversationConcepts(concepts, surveyBoardFrom(cardIds, positions, picks), survey.coverage, filled, CONVERSATION_COMBOS, Math.min(TOP, picks.length));
    return { main: p.main.map((c) => c.id), extra: p.extra.map((c) => c.id), suggested: new Set(p.main.filter((c) => c.suggested).map((c) => c.id)) };
  };
  const [plan, setPlan] = useState(() => makePlan(start.positions, start.picks, new Set(Object.keys(initial.reactions).filter((cid) => reactionFilled(initial.reactions[cid])))));
  const [order, setOrder] = useState<string[]>(() => plan.main);
  const [conceptIdx, setConceptIdx] = useState(() => { const i = order.findIndex((cid) => !reactionFilled(initial.reactions[cid])); return Math.max(0, i); });
  const [commentOpen, setCommentOpen] = useState(false);
  const [ending, setEnding] = useState({ missingPain: "", comment: "", contact: "", wantsResult: true, wantsTalk: false });
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const persisted = useRef(initial.reactions);
  const boardSave = useSaveQueue(board, (v) => saveSurveyAnswers(survey.token, id, surveyAnswers(v.positions, v.picks, v.comments)));
  const reactSave = useSaveQueue(reacts, async (map) => {
    for (const [cid, r] of Object.entries(map)) {
      if (persisted.current[cid] === r) continue;
      const res = await saveSurveyReaction(survey.token, id, cid, r);
      if (!res.ok) return res;
      persisted.current = { ...persisted.current, [cid]: r };
    }
    return { ok: true as const, savedAt: new Date().toISOString() };
  });
  const dirty = boardSave.dirty || reactSave.dirty, busy = boardSave.busy || reactSave.busy, error = boardSave.error ?? reactSave.error;

  const go = (s: Stage) => { setStage(s); setCommentOpen(false); scrollTop(); };
  const happen = cards.filter((c) => board.positions[c.id] === "acontece");
  const byId = useMemo(() => new Map(concepts.map((c) => [c.id, c])), [concepts]);
  const suggestedIds = plan.suggested;
  const moreLeft = plan.extra.filter((cid) => !order.includes(cid));

  function enterConcepts(positions = board.positions, picks = board.picks) {
    const next = makePlan(positions, picks, new Set(concepts.filter((c) => reactionFilled(reacts[c.id])).map((c) => c.id)));
    setPlan(next);
    setOrder(next.main);
    setConceptIdx(0);
    go("jogadas");
  }

  function openMore() {
    setOrder((o) => [...o, ...moreLeft]);
    setConceptIdx(order.length);
    scrollTop();
  }

  function afterCards(positions: Record<string, Position>) {
    const hap = cards.filter((c) => positions[c.id] === "acontece");
    if (hap.length >= 2) { go("prioridade"); return; }
    const picks = hap.map((c) => c.id);
    setBoard((b) => ({ ...b, picks }));
    enterConcepts(positions, picks);
  }

  function pick(cardId: string, position: Position) {
    const positions = { ...board.positions, [cardId]: position };
    const picks = position === "acontece" ? board.picks : board.picks.filter((x) => x !== cardId);
    setBoard({ ...board, positions, picks });
    if (cardIdx < cards.length - 1) setTimeout(() => { setCardIdx((i) => Math.min(i + 1, cards.length - 1)); setCommentOpen(false); }, 220);
    else setTimeout(() => afterCards(positions), 220);
  }

  const setReact = (cid: string, patch: Partial<SurveyReactionInput>) => setReacts((m) => ({ ...m, [cid]: { ...(m[cid] ?? emptyReaction()), ...patch } }));

  async function send() {
    if (sending) return;
    setSending(true); setSendError(null);
    try {
      const r = await finishSurvey(survey.token, id, ending);
      if (r.ok) onDone(); else setSendError(r.error);
    } catch { setSendError("Sem conexão. Tente de novo."); }
    setSending(false);
  }

  const answeredConcepts = concepts.filter((c) => reactionFilled(reacts[c.id])).length;
  const stageLabel = stage === "dores" ? `Situação ${cardIdx + 1} de ${cards.length}` : stage === "prioridade" ? "O que mais pesa" : stage === "jogadas" ? `Ideia ${conceptIdx + 1} de ${order.length}` : "Último passo";
  const total = cards.length + 1 + order.length + 1;
  const doneSteps = stage === "dores" ? cardIdx : stage === "prioridade" ? cards.length : stage === "jogadas" ? cards.length + 1 + conceptIdx : total - 1;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between gap-3 text-sm text-(--ink-3)"><span className="font-semibold text-(--forest)">{stageLabel}</span><SaveState dirty={dirty} busy={busy} error={error} /></div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-(--line)" role="progressbar" aria-valuenow={Math.round((doneSteps / total) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Andamento da pesquisa">
          <div className="h-full rounded-full bg-(--brand) transition-[width] duration-500" style={{ width: `${Math.round((doneSteps / total) * 100)}%` }} />
        </div>
      </div>

      {stage === "dores" && cards[cardIdx] && (() => {
        const c = cards[cardIdx];
        const cur = board.positions[c.id];
        return (
          <section className="card space-y-5">
            <div><p className="eyebrow">Isso acontece na sua instituição?</p><p className="mt-2 text-2xl leading-snug text-(--forest)">{c.text}</p></div>
            <div role="radiogroup" aria-label="Isso acontece aí?" className="grid grid-cols-3 gap-2">
              {POSITIONS.map((p) => (
                <button key={p} type="button" role="radio" aria-checked={cur === p} onClick={() => pick(c.id, p)}
                  className={`btn !h-auto !min-h-16 !flex-col !gap-1 !whitespace-normal !px-2 !py-3 !text-base !font-semibold ${cur === p ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
                  <Icon name={POSITION_ICON[p]} size={22} />{POSITION_LABEL[p]}
                </button>
              ))}
            </div>
            {commentOpen || board.comments[c.id] ? (
              <label className="block"><span className="label">Quer contar mais? (opcional)</span>
                <textarea className="input min-h-20 w-full !text-base" maxLength={600} value={board.comments[c.id] ?? ""} onChange={(e) => setBoard({ ...board, comments: { ...board.comments, [c.id]: e.target.value } })} /></label>
            ) : (
              <button type="button" className="text-sm font-semibold text-(--brand) underline" onClick={() => setCommentOpen(true)}>Quer comentar sobre esta situação?</button>
            )}
            <div className="flex items-center justify-between">
              <button type="button" className="btn btn-ghost" disabled={cardIdx === 0} onClick={() => { setCardIdx(cardIdx - 1); setCommentOpen(false); }}><Icon name="arrow_back" size={18} />Anterior</button>
              {cur && <button type="button" className="btn" onClick={() => (cardIdx < cards.length - 1 ? (setCardIdx(cardIdx + 1), setCommentOpen(false)) : afterCards(board.positions))}>Próxima<Icon name="arrow_forward" size={18} /></button>}
            </div>
          </section>
        );
      })()}

      {stage === "prioridade" && (
        <section className="card space-y-4">
          <div><p className="eyebrow">O que mais pesa</p>
            <h2 className="mt-1 text-2xl">Das situações que acontecem aí, quais mais pesam?</h2>
            <p className="mt-1 text-(--ink-2)">Toque em até {TOP}, começando pela que mais pesa. Toque de novo para tirar.</p></div>
          <div className="grid gap-2.5">
            {happen.map((c) => {
              const n = board.picks.indexOf(c.id) + 1;
              const full = board.picks.length >= TOP && !n;
              return (
                <button key={c.id} type="button" aria-pressed={n > 0} disabled={full}
                  onClick={() => setBoard({ ...board, picks: n ? board.picks.filter((x) => x !== c.id) : [...board.picks, c.id] })}
                  className={`btn !h-auto !min-h-14 !justify-start !gap-3 !whitespace-normal !px-4 !py-3 !text-left !text-lg ${n ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full text-base font-bold ${n ? "bg-white text-(--brand)" : "bg-(--brand-100) text-(--brand-800)"}`}>{n || ""}</span>{c.text}
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between">
            <button type="button" className="btn btn-ghost" onClick={() => { setCardIdx(cards.length - 1); go("dores"); }}><Icon name="arrow_back" size={18} />Voltar</button>
            <button type="button" className="btn btn-primary" disabled={!board.picks.length} onClick={() => enterConcepts()}>Continuar<Icon name="arrow_forward" size={18} /></button>
          </div>
        </section>
      )}

      {stage === "jogadas" && (order.length === 0 ? (
        <section className="card space-y-4"><p>Não há mais perguntas por aqui.</p><button type="button" className="btn btn-primary" onClick={() => go("fecho")}>Seguir para o envio</button></section>
      ) : (() => {
        const c = byId.get(order[conceptIdx]);
        if (!c) return null;
        const r = reacts[c.id] ?? emptyReaction();
        const names = seededOrder(c.names, `${id}:${c.id}`);
        const points = splitLines(c.howPoints);
        const last = conceptIdx >= order.length - 1;
        const hasDetail = r.buyMode !== null || !!r.preferredName || !!r.ownName.trim() || r.pricingModels.length > 0 || r.budgetSources.length > 0 || !!r.accelerator.trim();
        const detail = offerDetailOpen(r.makesSense, false) || hasDetail;
        return (
          <section className="space-y-4">
            <article className="rounded-2xl border-2 border-(--brand) bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center gap-2"><p className="eyebrow">Uma ideia em construção</p>{suggestedIds.has(c.id) && <span className="badge bg-(--brand-100) text-(--brand-800)">Ligada ao que mais pesa para você</span>}</div>
              <h2 className="mt-1 !text-2xl !leading-tight text-(--forest)">{c.title}</h2>
              {c.forWhom && <section className="mt-3"><h3 className="eyebrow mb-0.5">Para quem</h3><p className="text-lg leading-snug">{c.forWhom}</p></section>}
              {c.problem && <section className="mt-3"><h3 className="eyebrow mb-0.5">O problema</h3><p className="text-lg leading-snug">{c.problem}</p></section>}
              {points.length > 0 && (
                <section className="mt-3"><h3 className="eyebrow mb-1">Como funcionaria</h3>
                  <ol className="m-0 grid gap-2 pl-0">{points.map((p, i) => <li key={i} className="flex gap-3 text-lg leading-snug"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-(--brand-100) text-sm font-bold text-(--brand-800)">{i + 1}</span><span>{p}</span></li>)}</ol>
                </section>
              )}
              {c.changes && <section className="mt-3"><h3 className="eyebrow mb-0.5">O que muda</h3><p className="text-lg leading-snug">{c.changes}</p></section>}
            </article>

            <div className="card space-y-5">
              <div><h3 className="mb-2 text-lg font-semibold text-(--forest)">Isso faz sentido para a sua instituição?</h3>
                <Choice<MakesSense> label="Faz sentido?" options={MAKES_SENSE.map((k) => ({ key: k, label: MAKES_SENSE_LABEL[k] }))} value={r.makesSense} onPick={(k) => setReact(c.id, { makesSense: k })} /></div>
              {detail && (
                <>
                  <div><h3 className="mb-2 text-lg font-semibold text-(--forest)">Se fosse contratar, como seria?</h3>
                    <Choice<BuyMode> label="Como contrataria" options={BUY_MODES.map((k) => ({ key: k, label: BUY_MODE_LABEL[k] }))} value={r.buyMode} onPick={(k) => setReact(c.id, { buyMode: k })} /></div>
                  <div><h3 className="mb-1 text-lg font-semibold text-(--forest)">Qual seria a melhor forma de pagar?</h3>
                    <p className="mb-2 text-sm text-(--ink-3)">Pode marcar mais de uma.</p>
                    <MultiChoice<PricingModel> big label="Melhor forma de pagar" options={PRICING_MODELS.map((k) => ({ key: k, label: PRICING_MODEL_LABEL[k] }))} value={r.pricingModels} onChange={(k) => setReact(c.id, { pricingModels: k })} /></div>
                  <div><h3 className="mb-1 text-lg font-semibold text-(--forest)">De onde sairia o orçamento?</h3>
                    <p className="mb-2 text-sm text-(--ink-3)">Pode marcar mais de uma.</p>
                    <MultiChoice<BudgetSource> big label="De onde sairia o orçamento" options={BUDGET_SOURCES.map((k) => ({ key: k, label: BUDGET_SOURCE_LABEL[k] }))} value={r.budgetSources} onChange={(k) => setReact(c.id, { budgetSources: k })} /></div>
                  <label className="block"><span className="label">O que faria vocês decidirem mais rápido? <span className="font-normal text-(--ink-3)">(opcional)</span></span>
                    <textarea className="input min-h-20 w-full !text-base" maxLength={600} value={r.accelerator} onChange={(e) => setReact(c.id, { accelerator: e.target.value })} /></label>
                  {names.length > 0 && (
                    <div><h3 className="mb-2 text-lg font-semibold text-(--forest)">Qual nome descreve melhor?</h3>
                      <div role="radiogroup" aria-label="Nome que descreve melhor" className="grid gap-2">
                        {[...names, NO_NAME].map((n, i) => {
                          const none = n === NO_NAME;
                          return (
                            <button key={n} type="button" role="radio" aria-checked={r.preferredName === n} onClick={() => setReact(c.id, { preferredName: r.preferredName === n ? "" : n })}
                              className={`btn !h-auto !min-h-12 !justify-start !gap-3 !whitespace-normal !px-4 !py-2 !text-left !text-base !font-semibold ${r.preferredName === n ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
                              <span className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${r.preferredName === n ? "bg-white text-(--brand)" : "bg-(--brand-100) text-(--brand-800)"}`}>{none ? "—" : String.fromCharCode(65 + i)}</span>{n}
                            </button>
                          );
                        })}
                      </div></div>
                  )}
                  <label className="block"><span className="label">Como você chamaria isso na sua instituição? <span className="font-normal text-(--ink-3)">(opcional)</span></span>
                    <input className="input !min-h-12 w-full !text-base" maxLength={200} value={r.ownName} onChange={(e) => setReact(c.id, { ownName: e.target.value })} /></label>
                </>
              )}
              {(r.makesSense !== null || !!r.missing.trim()) && (
                <label className="block"><span className="label">O que falta ou sobra nesta ideia? <span className="font-normal text-(--ink-3)">(opcional)</span></span>
                  <textarea className="input min-h-20 w-full !text-base" maxLength={600} value={r.missing} onChange={(e) => setReact(c.id, { missing: e.target.value })} /></label>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" className="btn btn-ghost" disabled={conceptIdx === 0} onClick={() => { setConceptIdx(conceptIdx - 1); scrollTop(); }}><Icon name="arrow_back" size={18} />Anterior</button>
              <div className="flex flex-wrap gap-2">
                {last && moreLeft.length > 0 && <button type="button" className="btn" onClick={openMore}>Opinar sobre mais {moreLeft.length} ideia{moreLeft.length === 1 ? "" : "s"}</button>}
                {!last && <button type="button" className="btn" onClick={() => go("fecho")}><Icon name="send" size={16} />Enviar agora{answeredConcepts ? ` (${answeredConcepts} ideia${answeredConcepts === 1 ? "" : "s"})` : ""}</button>}
                <button type="button" className="btn btn-primary" onClick={() => (last ? go("fecho") : (setConceptIdx(conceptIdx + 1), scrollTop()))}>
                  {last ? "Concluir" : reactionFilled(r) ? "Próxima ideia" : "Pular"}<Icon name="arrow_forward" size={18} /></button>
              </div>
            </div>
            <p className="text-center text-sm text-(--ink-3)">Escolhemos {order.length} ideias para você{moreLeft.length > 0 ? `; há mais ${moreLeft.length} se quiser ajudar ainda mais` : ""}. Quando quiser parar, toque em “Enviar agora”.</p>
          </section>
        );
      })())}

      {stage === "fecho" && (
        <section className="card space-y-4">
          <div><p className="eyebrow">Último passo</p><h2 className="mt-1 text-2xl">Quer acrescentar algo?</h2>
            <p className="mt-1 text-(--ink-2)">Você respondeu {Object.keys(board.positions).length} de {cards.length} situações e {answeredConcepts} de {concepts.length} ideias.</p></div>
          <label className="block"><span className="label">Alguma dificuldade importante que não apareceu? <span className="font-normal text-(--ink-3)">(opcional)</span></span>
            <textarea className="input min-h-24 w-full !text-base" maxLength={2000} value={ending.missingPain} onChange={(e) => setEnding({ ...ending, missingPain: e.target.value })} /></label>
          <label className="block"><span className="label">Algum comentário final? <span className="font-normal text-(--ink-3)">(opcional)</span></span>
            <textarea className="input min-h-20 w-full !text-base" maxLength={2000} value={ending.comment} onChange={(e) => setEnding({ ...ending, comment: e.target.value })} /></label>
          <div className="rounded-xl border border-dashed border-(--line-strong) p-4">
            <p className="font-semibold text-(--forest)">Quer receber o resultado ou conversar conosco?</p>
            <p className="mb-2 text-sm text-(--ink-3)">Opcional. O contato fica separado das suas respostas, que continuam anônimas.</p>
            <input className="input !min-h-12 w-full !text-base" maxLength={200} placeholder="E-mail ou telefone" aria-label="Contato" value={ending.contact} onChange={(e) => setEnding({ ...ending, contact: e.target.value })} />
            {ending.contact.trim() && (
              <div className="mt-2 flex flex-wrap gap-4 text-base">
                <label className="flex items-center gap-2"><input type="checkbox" checked={ending.wantsResult} onChange={(e) => setEnding({ ...ending, wantsResult: e.target.checked })} />Quero receber o resultado</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={ending.wantsTalk} onChange={(e) => setEnding({ ...ending, wantsTalk: e.target.checked })} />Topo uma conversa de 20 minutos</label>
              </div>
            )}
          </div>
          {sendError && <p role="alert" className="text-sm font-semibold text-(--danger)">{sendError}</p>}
          <div className="flex items-center justify-between">
            <button type="button" className="btn btn-ghost" onClick={() => go(order.length ? "jogadas" : "dores")}><Icon name="arrow_back" size={18} />Voltar</button>
            <button type="button" className="btn btn-primary !min-h-12 !px-6 !text-lg" disabled={sending || dirty || busy} onClick={send}><Icon name="send" size={18} />{sending ? "Enviando…" : dirty || busy ? "Salvando…" : "Enviar respostas"}</button>
          </div>
        </section>
      )}
    </div>
  );
}
