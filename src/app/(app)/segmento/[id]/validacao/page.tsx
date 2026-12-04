import Link from "next/link";
import { deleteInterview, deleteReferralForm, dismissSuggestedCardForm, promoteSuggestedCardForm, setReferralStatusForm, startInterview } from "@/app/actions/validation";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Flash } from "@/components/Flash";
import { Icon } from "@/components/Icon";
import { StatTile } from "@/components/StatTile";
import { SurveyCampaigns } from "@/components/SurveyCampaigns";
import { SubmitButton } from "@/components/SubmitButton";
import { BackLink, Notice, PageHeader, ProgressBar, Tabs } from "@/components/ui";
import { requireSegmentAccess } from "@/lib/segment-data";
import {
  BUDGET_SOURCES, BUDGET_SOURCE_LABEL, BUY_MODE_LABEL, BUY_MODES, COVERAGE_TARGET, GOAL, MAKES_SENSE, MAKES_SENSE_LABEL, PRICING_MODELS, PRICING_MODEL_LABEL, REFERRAL_KIND_LABEL, REFERRAL_STATUS, REFERRAL_STATUS_LABEL,
  SAME_DECIDER, SAME_DECIDER_LABEL, TOP, answerLabel, groupByProfile, progressOf, quoteLines, summarizeCards, summarizeConcepts, topCards,
  type ProfileGroup,
} from "@/lib/validation";
import {
  loadAnswers, loadCards, loadConcepts, loadInterviews, loadOfferReactions, loadReactions, loadReferrals, loadReviewRows, loadSuggestedCards, loadSurveyContacts, loadSurveys,
  type ReferralRow, type SuggestedCard,
} from "@/lib/validation-data";

type SP = Promise<Record<string, string | string[] | undefined>>;
const brDate = (iso: string) => (iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(`${iso}T00:00:00Z`)) : "");

/** Validação com clientes de um segmento: revisão interna das dores, entrevistas (cartões e combinações) e o que elas mostram. */
export default async function ValidacaoPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, config, segment } = await requireSegmentAccess(id);
  const tab = sp.tab === "resultados" ? "resultados" : sp.tab === "pesquisa" ? "pesquisa" : sp.tab === "indicacoes" ? "indicacoes" : "entrevistas";
  const origem = sp.origem === "pesquisa" ? "pesquisa" : sp.origem === "todas" ? "todas" : "entrevistas";
  const base = `/segmento/${id}/validacao`;

  const buCode = new Map(config.bus.map((b) => [b.id, b.code]));
  const [cardsAll, conceptsAll, everyone, review, surveys, contacts, suggested, referrals] = await Promise.all([
    loadCards(supabase, id), loadConcepts(supabase, id, buCode), loadInterviews(supabase, id), loadReviewRows(supabase, id, buCode), loadSurveys(supabase, id), loadSurveyContacts(supabase, id),
    loadSuggestedCards(supabase, id), loadReferrals(supabase, id),
  ]);
  const cards = cardsAll.filter((c) => c.active);
  const concepts = conceptsAll.filter((c) => c.active);
  // a meta de entrevistas e a lista de entrevistas contam só as conduzidas; a pesquisa por link tem a sua própria aba
  const interviews = everyone.filter((i) => i.source === "entrevista");
  const responses = everyone.filter((i) => i.source === "pesquisa");
  const concluded = interviews.filter((i) => i.status === "concluida");
  const pool = origem === "pesquisa" ? responses : origem === "todas" ? everyone : interviews;
  const poolDone = pool.filter((i) => i.status === "concluida");
  const ivIds = everyone.map((i) => i.id);
  const [answers, reactions, offerReactions] = await Promise.all([loadAnswers(supabase, ivIds), loadReactions(supabase, ivIds), loadOfferReactions(supabase, ivIds)]);
  const progress = progressOf(concluded.length);
  const bandC = review.filter((r) => r.band === "C");
  const reviewedC = bandC.filter((r) => r.status !== "pendente").length;
  const answersBy = new Map<string, number>();
  for (const a of answers) answersBy.set(a.interviewId, (answersBy.get(a.interviewId) ?? 0) + 1);
  const reactionsBy = new Map<string, number>();
  for (const r of reactions) reactionsBy.set(r.interviewId, (reactionsBy.get(r.interviewId) ?? 0) + 1);
  const answered = new Map(everyone.map((i) => [i.id, { cards: answersBy.get(i.id) ?? 0, concepts: reactionsBy.get(i.id) ?? 0 }]));
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());

  return (
    <div>
      <Flash ok={sp.ok} erro={sp.erro} />
      <BackLink href={`/segmento/${id}`}>Voltar ao segmento</BackLink>
      <PageHeader title={`Validação com clientes · ${segment.name}`} subtitle="Confirmar, corrigir ou descartar as dores dos pitches com quem vive o problema, e testar as combinações de ofertas e os nomes.">
        <Link href={`/admin/combinacoes?segmento=${id}`} className="btn"><Icon name="edit" size={16} />Combinações</Link>
        <Link href={`/admin/cartoes?segmento=${id}`} className="btn"><Icon name="edit" size={16} />Cartões de dor</Link>
      </PageHeader>

      <section aria-label="Andamento" className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card sm:col-span-2 xl:col-span-1">
          <div className="eyebrow">Meta do segmento</div>
          <div className="mt-0.5 font-[family-name:var(--font-oswald)] text-3xl font-medium leading-none text-(--forest) tabular-nums">{progress.done}<span className="text-lg text-(--ink-3)"> / {GOAL}</span></div>
          <div className="mt-2"><ProgressBar done={Math.min(progress.done, GOAL)} total={GOAL} unit="entrevistas concluídas" /></div>
          <p className="mt-1.5 text-xs text-(--ink-3)">{progress.reached ? "Validação mínima alcançada." : `Faltam ${progress.remaining} para a validação mínima.`}</p>
        </div>
        <StatTile icon="assignment" label="Etapa 1 · dores revisadas" value={<>{reviewedC}<span className="text-lg text-(--ink-3)"> / {bandC.length}</span></>} hint="faixa C, antes das entrevistas" />
        <StatTile icon="list_alt" tone="accent" label="Cartões de dor" value={cards.length} hint="para o cliente posicionar" />
        <StatTile icon="target" tone="forest" label="Combinações a testar" value={concepts.length} hint="com nomes candidatos" />
      </section>

      <section aria-label="Etapas" className="mb-6 grid gap-3 lg:grid-cols-3">
        <div className="card flex flex-col">
          <p className="eyebrow">Etapa 1 · interna</p>
          <h2 className="mt-1 text-lg">Revisar as dores dos pitches</h2>
          <p className="mt-1 flex-1 text-sm text-(--ink-2)">O líder confere, antes das entrevistas, as dores da faixa C (genéricas ou de uma linha) e escreve como o segmento as vê.</p>
          <Link href={`${base}/revisao`} className="btn btn-primary mt-3 self-start">Abrir a revisão<Icon name="arrow_forward" size={16} /></Link>
        </div>
        <div className="card flex flex-col">
          <p className="eyebrow">Etapa 2 · com o cliente</p>
          <h2 className="mt-1 text-lg">Conversa e cartões de dor</h2>
          <p className="mt-1 flex-1 text-sm text-(--ink-2)">Perguntas abertas e um painel em que o cliente põe cada cartão em “acontece aqui”, “não acontece” ou “não sei” e ordena pelo que mais pesa.</p>
        </div>
        <div className="card flex flex-col">
          <p className="eyebrow">Etapa 3 · com o cliente</p>
          <h2 className="mt-1 text-lg">Validar as combinações</h2>
          <p className="mt-1 flex-1 text-sm text-(--ink-2)">O cliente reage às combinações ligadas ao que mais pesa para ele: se faz sentido, quem compraria, o que falta e qual nome usaria.</p>
        </div>
      </section>

      {cards.length === 0 && <Notice tone="warn" className="mb-4">Ainda não há cartões de dor neste segmento. Cadastre em <Link href={`/admin/cartoes?segmento=${id}`} className="font-semibold underline">Cartões de dor</Link> antes de entrevistar.</Notice>}

      <Tabs current={tab} items={[{ key: "entrevistas", label: `Entrevistas (${interviews.length})`, href: base }, { key: "pesquisa", label: `Pesquisa por link (${responses.length})`, href: `${base}?tab=pesquisa` }, { key: "indicacoes", label: `Indicações (${referrals.length})`, href: `${base}?tab=indicacoes` }, { key: "resultados", label: "Resultados", href: `${base}?tab=resultados` }]} />

      {tab === "pesquisa" ? (
        <SurveyCampaigns segmentId={id} segmentName={segment.name} surveys={surveys} responses={responses} contacts={contacts} cardCount={cards.length} conceptCount={concepts.length} answered={answered} />
      ) : tab === "indicacoes" ? (
        <Referrals segmentId={id} referrals={referrals} interviews={everyone} />
      ) : tab === "entrevistas" ? (
        <div className="space-y-5">
          <form action={startInterview} className="card">
            <input type="hidden" name="segment_id" value={id} />
            <h2 className="mb-1 text-lg">Nova entrevista</h2>
            <p className="mb-3 text-sm text-(--ink-3)">Sem nome da pessoa nem da empresa. Você pode completar depois, na própria entrevista.</p>
            <div className="grid gap-3 md:grid-cols-5">
              <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Cargo</span><input name="role" className="input w-full" maxLength={120} placeholder="Ex.: Gerente de TI" /></label>
              <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Tipo de instituição</span><input name="org_type" className="input w-full" maxLength={120} /></label>
              <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Porte</span><input name="org_size" className="input w-full" maxLength={120} /></label>
              <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Data</span><input name="held_on" type="date" defaultValue={today} className="input w-full" /></label>
              <div className="flex items-end"><SubmitButton className="btn btn-primary w-full" pendingLabel="Abrindo…"><Icon name="add" size={18} />Começar</SubmitButton></div>
            </div>
          </form>

          {interviews.length === 0 ? (
            <p className="rounded-xl border border-dashed border-(--line-strong) p-6 text-(--ink-3)">Nenhuma entrevista ainda. A meta é {GOAL} concluídas por segmento.</p>
          ) : (
            <div className="card overflow-x-auto !p-0">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-(--line) text-left text-(--ink-3)"><th className="px-4 py-2.5">Data</th><th className="px-4 py-2.5">Entrevistado</th><th className="px-4 py-2.5">Conduziu</th><th className="px-4 py-2.5">Cartões</th><th className="px-4 py-2.5">Combinações</th><th className="px-4 py-2.5">Situação</th><th className="px-4 py-2.5"><span className="sr-only">Ações</span></th></tr></thead>
                <tbody>
                  {interviews.map((i) => (
                    <tr key={i.id} className="border-b border-(--line) last:border-0">
                      <td className="px-4 py-2.5 tabular-nums">{brDate(i.heldOn)}</td>
                      <td className="px-4 py-2.5">{[i.role, i.orgType, i.orgSize].filter(Boolean).join(" · ") || <span className="text-(--ink-3)">a informar</span>}</td>
                      <td className="px-4 py-2.5">{i.conductor || "—"}</td>
                      <td className="px-4 py-2.5 tabular-nums">{answersBy.get(i.id) ?? 0} / {cards.length}</td>
                      <td className="px-4 py-2.5 tabular-nums">{reactionsBy.get(i.id) ?? 0}</td>
                      <td className="px-4 py-2.5"><span className={`badge ${i.status === "concluida" ? "bg-(--brand) text-white" : "bg-amber-100 text-amber-900"}`}>{i.status === "concluida" ? "Concluída" : "Em andamento"}</span></td>
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-2">
                          <Link href={`${base}/entrevista/${i.id}`} className="btn btn-sm">{i.status === "concluida" ? "Ver" : "Continuar"}</Link>
                          <form action={deleteInterview}><input type="hidden" name="segment_id" value={id} /><input type="hidden" name="interview_id" value={i.id} />
                            <ConfirmSubmit className="btn btn-sm btn-ghost btn-danger" danger title="Apagar a entrevista?" message="As respostas, as reações e as anotações desta entrevista serão apagadas. Não dá para desfazer." confirmLabel="Apagar"><Icon name="delete" size={14} />Apagar</ConfirmSubmit>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <Results
          segmentBase={base} segmentId={id} suggested={suggested} answers={answers} interviews={everyone}
          cards={cards} concepts={concepts}
          concluded={poolDone}
          origem={origem} counts={{ entrevistas: concluded.length, pesquisa: responses.filter((i) => i.status === "concluida").length }}
          cardStats={summarizeCards(cards.map((c) => c.id), answers, new Set(poolDone.map((i) => i.id)))}
          conceptStats={summarizeConcepts(concepts.map((c) => c.id), reactions, new Set(poolDone.map((i) => i.id)), offerReactions)}
          profiles={[
            { title: "Por tipo de instituição", groups: groupByProfile(poolDone, "orgType", cards.map((c) => c.id), answers) },
            { title: "Por porte", groups: groupByProfile(poolDone, "orgSize", cards.map((c) => c.id), answers) },
            { title: "Por estado", groups: groupByProfile(poolDone, "region", cards.map((c) => c.id), answers) },
          ]}
        />
      )}
    </div>
  );
}

const ORIGEM_LABEL = { entrevistas: "Entrevistas", pesquisa: "Pesquisa por link", todas: "Todas" } as const;

function Results({ segmentBase, segmentId, suggested, answers, interviews, cards, concepts, concluded, cardStats, conceptStats, origem, counts, profiles }: {
  segmentBase: string; segmentId: string; suggested: SuggestedCard[]; answers: Awaited<ReturnType<typeof loadAnswers>>; interviews: Awaited<ReturnType<typeof loadInterviews>>; cards: Awaited<ReturnType<typeof loadCards>>; concepts: Awaited<ReturnType<typeof loadConcepts>>; concluded: Awaited<ReturnType<typeof loadInterviews>>;
  cardStats: ReturnType<typeof summarizeCards>; conceptStats: ReturnType<typeof summarizeConcepts>;
  origem: keyof typeof ORIGEM_LABEL; counts: { entrevistas: number; pesquisa: number }; profiles: { title: string; groups: ProfileGroup[] }[];
}) {
  const n = concluded.length;
  const chips = (
    <nav aria-label="Origem das respostas" className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-(--ink-3)">Origem:</span>
      {(Object.keys(ORIGEM_LABEL) as (keyof typeof ORIGEM_LABEL)[]).map((k) => (
        <Link key={k} href={`${segmentBase}?tab=resultados&origem=${k}`} aria-current={k === origem ? "page" : undefined}
          className={`btn btn-sm ${k === origem ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>{ORIGEM_LABEL[k]}{k !== "todas" ? ` (${counts[k]})` : ` (${counts.entrevistas + counts.pesquisa})`}</Link>
      ))}
    </nav>
  );
  const suggestedBlock = <SuggestedCards segmentId={segmentId} suggested={suggested} answers={answers} interviews={interviews} />;
  if (n === 0) return <div className="space-y-4">{chips}<p className="rounded-xl border border-dashed border-(--line-strong) p-6 text-(--ink-3)">Os resultados aparecem aqui quando houver {origem === "pesquisa" ? "respostas enviadas" : "entrevistas concluídas"}.</p>{suggestedBlock}</div>;
  const text = new Map(cards.map((c) => [c.id, c.text]));
  const ranked = [...cardStats].filter((s) => s.answered > 0).sort((a, b) => b.top - a.top || b.acontece - a.acontece || (a.meanRank ?? 99) - (b.meanRank ?? 99));
  const title = new Map(concepts.map((c) => [c.id, c.title]));
  const offerName = new Map(concepts.flatMap((c) => c.offers.map((o): [string, string] => [`${c.id}|${o.offerId}`, o.label.trim() || o.name])));
  const quotes = concluded.flatMap((i) => quoteLines(i.quotes).map((q) => ({ q, who: [i.role, i.orgType].filter(Boolean).join(", ") })));
  const missingPains = concluded.filter((i) => i.source === "pesquisa").flatMap((i) => (i.openNotes.trim() ? [{ q: i.openNotes.trim().replace(/\n+/g, " "), who: [i.role, i.orgType].filter(Boolean).join(", ") }] : []));
  const g1 = (groups: ProfileGroup[]) => groups.some((g) => g.interviewIds.length < GOAL);
  return (
    <div className="space-y-6">
      {chips}
      <div className="flex flex-wrap items-center gap-3">
        <Notice tone="info" className="flex-1">Considera só as <b>{n}</b> {origem === "pesquisa" ? "resposta" : "entrevista"}{n === 1 ? "" : "s"} {origem === "pesquisa" ? "enviada" : "concluída"}{n === 1 ? "" : "s"}{origem === "todas" ? " (entrevistas e pesquisa juntas)" : ""}. “Entre os que mais pesam” = posição 1 a {TOP} na ordem de quem respondeu{origem !== "entrevistas" ? "; na pesquisa só as até " + TOP + " escolhidas recebem posição" : ""}.</Notice>
        <a href={`${segmentBase}/relatorio?origem=${origem}`} className="btn btn-primary"><Icon name="download" size={18} />Baixar relatório (.md)</a>
      </div>

      <section>
        <h2 className="mb-2">Dores: o que acontece e o que mais pesa</h2>
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-(--line) text-left text-(--ink-3)"><th className="px-4 py-2.5">Cartão</th><th className="px-4 py-2.5">Acontece</th><th className="px-4 py-2.5">Não acontece</th><th className="px-4 py-2.5">Não sei</th><th className="px-4 py-2.5">Mais pesam</th><th className="px-4 py-2.5">Posição média</th></tr></thead>
            <tbody>
              {ranked.map((s) => (
                <tr key={s.cardId} className="border-b border-(--line) align-top last:border-0">
                  <td className="max-w-md px-4 py-2.5">{text.get(s.cardId)}</td>
                  <td className="px-4 py-2.5 tabular-nums">{s.acontece} <span className="text-(--ink-3)">de {s.answered}</span></td>
                  <td className="px-4 py-2.5 tabular-nums">{s.naoAcontece}</td>
                  <td className="px-4 py-2.5 tabular-nums">{s.naoSei}</td>
                  <td className="px-4 py-2.5 font-semibold tabular-nums">{s.top}</td>
                  <td className="px-4 py-2.5 tabular-nums">{s.meanRank === null ? "—" : s.meanRank.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {suggestedBlock}

      {concepts.some((c) => c.active) && (
        <section>
          <h2 className="mb-2">Cobertura das combinações</h2>
          <p className="mb-2 text-sm text-(--ink-3)">Cada combinação precisa de pelo menos {COVERAGE_TARGET} reações. Na próxima entrevista, o roteiro puxa primeiro as que têm menos.</p>
          <div className="card !p-3">
            <ul className="m-0 grid gap-x-6 gap-y-1.5 pl-0 text-sm md:grid-cols-2">
              {conceptStats.filter((s) => concepts.find((c) => c.id === s.conceptId)?.active).sort((a, b) => a.reactions - b.reactions).map((s) => (
                <li key={s.conceptId} className="flex list-none items-center gap-2">
                  <span className="min-w-0 flex-1 truncate" title={title.get(s.conceptId)}>{title.get(s.conceptId)}</span>
                  <span className={`badge tabular-nums ${s.reactions >= COVERAGE_TARGET ? "bg-(--brand-100) text-(--brand-800)" : "bg-amber-100 text-amber-900"}`}>{s.reactions}/{COVERAGE_TARGET}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {conceptStats.some((s) => s.reactions > 0) && (
        <section>
          <h2 className="mb-2">Combinações</h2>
          <div className="grid gap-3 lg:grid-cols-2">
            {conceptStats.filter((s) => s.reactions > 0).map((s) => {
              const votes = Object.entries(s.nameVotes).sort((a, b) => b[1] - a[1]);
              return (
                <article key={s.conceptId} className="card space-y-2 text-sm">
                  <h3 className="text-base font-semibold text-(--forest)">{title.get(s.conceptId)} <span className="font-normal text-(--ink-3)">· {s.reactions} reaç{s.reactions === 1 ? "ão" : "ões"}</span></h3>
                  <p><b>Faz sentido:</b> {MAKES_SENSE.map((k) => `${MAKES_SENSE_LABEL[k]} ${s.sense[k]}`).join(" · ")}</p>
                  <p><b>Compraria:</b> {BUY_MODES.map((k) => `${BUY_MODE_LABEL[k]} ${s.buy[k]}`).join(" · ")}</p>
                  {s.same.mesma + s.same.diferentes + s.same.nao_sei > 0 && <p><b>Quem decide:</b> {SAME_DECIDER.map((k) => `${SAME_DECIDER_LABEL[k]} ${s.same[k]}`).join(" · ")}</p>}
                  {Object.keys(s.offers).length > 0 && (
                    <div><b>Por oferta:</b>
                      <ul className="m-0 mt-1 grid gap-1 pl-5">
                        {Object.entries(s.offers).map(([offerId, o]) => (
                          <li key={offerId}>{offerName.get(`${s.conceptId}|${offerId}`) ?? "Oferta"}: faz sentido {o.fazSentido} · <span className={o.tirar > 0 ? "font-semibold text-red-800" : ""}>tiraria {o.tirar}</span> · não sei {o.naoSei}{o.deciders.length > 0 && <span className="text-(--ink-3)"> · decide: {o.deciders.join("; ")}</span>}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {PRICING_MODELS.some((k) => s.pricing[k] > 0) && <p><b>Melhor forma de contratar:</b> {PRICING_MODELS.filter((k) => s.pricing[k] > 0).map((k) => `${PRICING_MODEL_LABEL[k]} ${s.pricing[k]}`).join(" · ")}</p>}
                  {BUDGET_SOURCES.some((k) => s.budget[k] > 0) && <p><b>De onde sairia o orçamento:</b> {BUDGET_SOURCES.filter((k) => s.budget[k] > 0).map((k) => `${BUDGET_SOURCE_LABEL[k]} ${s.budget[k]}`).join(" · ")}</p>}
                  {s.dependsOn.length > 0 && <p><b>Depende de:</b> {s.dependsOn.map((x) => `“${x}”`).join(" · ")}</p>}
                  {s.accelerators.length > 0 && <p><b>O que aceleraria o fechamento:</b> {s.accelerators.map((x) => `“${x}”`).join(" · ")}</p>}
                  {votes.length > 0 && <p><b>Nome preferido:</b> {votes.map(([name, v]) => `${name} (${v})`).join(" · ")}</p>}
                  {s.ownNames.length > 0 && <p><b>Como o cliente chamaria:</b> {s.ownNames.map((x) => `“${x}”`).join(", ")}</p>}
                  {s.buyers.length > 0 && <p><b>Quem compraria:</b> {s.buyers.join("; ")}</p>}
                  {s.missing.length > 0 && <p><b>O que falta ou sobra:</b> {s.missing.join("; ")}</p>}
                  {s.barriers.length > 0 && <p><b>O que impediria:</b> {s.barriers.join("; ")}</p>}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {profiles.filter((p) => p.groups.length > 1 || (p.groups.length === 1 && p.groups[0].key !== "Não informado")).map((p) => (
        <section key={p.title}>
          <h2 className="mb-2">{p.title}</h2>
          <div className="card overflow-x-auto !p-0">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-(--line) text-left text-(--ink-3)"><th className="px-4 py-2.5">Grupo</th><th className="px-4 py-2.5">Respostas</th><th className="px-4 py-2.5">O que mais pesa (quantos o puseram entre os {TOP} primeiros · quantos disseram que acontece)</th></tr></thead>
              <tbody>
                {p.groups.map((g) => (
                  <tr key={g.key} className="border-b border-(--line) align-top last:border-0">
                    <td className="px-4 py-2.5 font-semibold">{g.key}</td>
                    <td className="px-4 py-2.5 tabular-nums">{g.interviewIds.length}</td>
                    <td className="px-4 py-2.5">
                      <ol className="m-0 grid gap-1 pl-5">{topCards(g.cards).map((s) => <li key={s.cardId}>{text.get(s.cardId)} <span className="text-(--ink-3) tabular-nums">· {s.top} · {s.acontece}/{s.answered}</span></li>)}</ol>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {g1(p.groups) && <p className="mt-1 text-xs text-(--ink-3)">Grupos com poucas respostas mostram uma tendência, não um resultado.</p>}
        </section>
      ))}

      {missingPains.length > 0 && (
        <section>
          <h2 className="mb-2">Dores que não estavam nos cartões</h2>
          <ul className="card m-0 grid gap-1.5 pl-9 text-sm">{missingPains.map((x, i) => <li key={i}>{x.q}{x.who && <span className="text-(--ink-3)"> ({x.who})</span>}</li>)}</ul>
        </section>
      )}

      {quotes.length > 0 && (
        <section>
          <h2 className="mb-2">Nas palavras do cliente</h2>
          <ul className="card m-0 grid gap-1.5 pl-9 text-sm">{quotes.map((x, i) => <li key={i}>“{x.q}”{x.who && <span className="text-(--ink-3)"> ({x.who})</span>}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

const WHO = (i: { role: string; orgType: string; orgSize: string } | undefined) => (i ? [i.role, i.orgType, i.orgSize].filter(Boolean).join(" · ") : "") || "entrevistado sem cargo informado";

/** Dores que o cliente acrescentou no cartão em branco: o líder promove (vira cartão do segmento) ou descarta. */
function SuggestedCards({ segmentId, suggested, answers, interviews }: {
  segmentId: string; suggested: SuggestedCard[]; answers: Awaited<ReturnType<typeof loadAnswers>>; interviews: Awaited<ReturnType<typeof loadInterviews>>;
}) {
  if (!suggested.length) return null;
  const iv = new Map(interviews.map((i) => [i.id, i]));
  const open = suggested.filter((c) => !c.dismissed), dismissed = suggested.filter((c) => c.dismissed);
  const row = (c: SuggestedCard) => {
    const a = answers.find((x) => x.cardId === c.id);
    return (
      <li key={c.id} className="flex list-none flex-wrap items-start gap-3 border-b border-(--line) px-4 py-3 last:border-0">
        <div className="min-w-0 flex-1">
          <p>{c.text}</p>
          <p className="mt-0.5 text-xs text-(--ink-3)">{WHO(iv.get(c.interviewId))} · {answerLabel(a)}</p>
        </div>
        <div className="flex gap-2">
          {!c.dismissed && (
            <form action={promoteSuggestedCardForm}><input type="hidden" name="segment_id" value={segmentId} /><input type="hidden" name="id" value={c.id} />
              <SubmitButton className="btn btn-sm btn-primary" pendingLabel="Promovendo…"><Icon name="add" size={14} />Promover a cartão</SubmitButton></form>
          )}
          <form action={dismissSuggestedCardForm}><input type="hidden" name="segment_id" value={segmentId} /><input type="hidden" name="id" value={c.id} /><input type="hidden" name="dismissed" value={c.dismissed ? "0" : "1"} />
            <SubmitButton className="btn btn-sm" pendingLabel="…">{c.dismissed ? "Reabrir" : "Descartar"}</SubmitButton></form>
        </div>
      </li>
    );
  };
  return (
    <section>
      <h2 className="mb-1">Dores sugeridas pelos clientes</h2>
      <p className="mb-2 text-sm text-(--ink-3)">Citadas no cartão “em branco”. Ao promover, a dor vira cartão do segmento: entra nas próximas entrevistas e na pesquisa por link.</p>
      <ul className="card m-0 !p-0">{open.map(row)}</ul>
      {dismissed.length > 0 && (
        <details className="mt-2"><summary className="cursor-pointer text-sm text-(--ink-3)">Descartadas ({dismissed.length})</summary><ul className="card m-0 mt-2 !p-0">{dismissed.map(row)}</ul></details>
      )}
    </section>
  );
}

/** Pessoas a ouvir e grupos para a pesquisa por link, indicados nas entrevistas. Guarda nome e contato, por isso só a Diretoria e o líder veem. */
function Referrals({ segmentId, referrals, interviews }: { segmentId: string; referrals: ReferralRow[]; interviews: Awaited<ReturnType<typeof loadInterviews>> }) {
  const iv = new Map(interviews.map((i) => [i.id, i]));
  if (!referrals.length) return <p className="rounded-xl border border-dashed border-(--line-strong) p-6 text-(--ink-3)">Nenhuma indicação ainda. No fim de cada entrevista, pergunte quem mais ouvir e se o entrevistado conhece um grupo para a pesquisa por link.</p>;
  const block = (title: string, list: ReferralRow[]) => list.length > 0 && (
    <section>
      <h2 className="mb-2">{title} ({list.length})</h2>
      <ul className="card m-0 !p-0">
        {list.map((r) => (
          <li key={r.id} className="flex list-none flex-wrap items-start gap-3 border-b border-(--line) px-4 py-3 last:border-0">
            <div className="min-w-0 flex-1 text-sm">
              <p><b>{r.name}</b>{[r.role, r.org].filter(Boolean).length > 0 && <span className="text-(--ink-2)"> · {[r.role, r.org].filter(Boolean).join(" · ")}</span>}</p>
              {r.contact && <p className="text-(--ink-2)">{r.contact}</p>}
              {r.note && <p className="text-(--ink-3)">{r.note}</p>}
              <p className="mt-0.5 text-xs text-(--ink-3)">Indicada em {r.interviewId ? WHO(iv.get(r.interviewId)) : "entrevista apagada"}{r.kind === "pessoa" ? (r.mayCite ? " · pode citar quem indicou" : " · não citar quem indicou") : ""}</p>
            </div>
            <div className="flex items-center gap-2">
              <form action={setReferralStatusForm} className="flex items-center gap-1.5"><input type="hidden" name="segment_id" value={segmentId} /><input type="hidden" name="id" value={r.id} />
                <select name="status" defaultValue={r.status} className="input !min-h-9 text-sm" aria-label="Situação da indicação">{REFERRAL_STATUS.map((k) => <option key={k} value={k}>{REFERRAL_STATUS_LABEL[k]}</option>)}</select>
                <SubmitButton className="btn btn-sm" pendingLabel="…">Atualizar</SubmitButton></form>
              <form action={deleteReferralForm}><input type="hidden" name="segment_id" value={segmentId} /><input type="hidden" name="id" value={r.id} />
                <ConfirmSubmit className="btn btn-sm btn-ghost btn-danger" danger title="Apagar a indicação?" message="O nome e o contato serão apagados. Não dá para desfazer." confirmLabel="Apagar"><Icon name="delete" size={14} />Apagar</ConfirmSubmit></form>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="space-y-5">
      <Notice tone="info">Aqui ficam nome e contato de quem foi indicado. Só a Diretoria Corporativa e o líder do segmento veem. {REFERRAL_KIND_LABEL.pessoa}s viram novas entrevistas; {REFERRAL_KIND_LABEL.grupo.toLowerCase()}s viram campanhas da pesquisa por link.</Notice>
      {block("Pessoas a ouvir", referrals.filter((r) => r.kind === "pessoa"))}
      {block("Grupos para a pesquisa por link", referrals.filter((r) => r.kind === "grupo"))}
    </div>
  );
}
