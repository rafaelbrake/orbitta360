import { deleteInterview } from "@/app/actions/validation";
import { deleteSurveyContactForm, saveSurveyForm, setSurveyStatusForm } from "@/app/actions/survey";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { CopyLink } from "@/components/CopyLink";
import { Icon } from "@/components/Icon";
import { SubmitButton } from "@/components/SubmitButton";
import { Notice } from "@/components/ui";
import { SURVEY_STATUS_LABEL, defaultSurveyOptions, surveyPath } from "@/lib/validation";
import type { InterviewRow, SurveyContactRow, SurveyRow } from "@/lib/validation-data";

const brDate = (iso: string) => (iso ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso)) : "");

function CampaignFields({ s, defaults }: { s?: SurveyRow; defaults: { orgTypes: string; orgSizes: string } }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <label className="block md:col-span-2"><span className="mb-1 block text-sm font-semibold text-(--forest)">Nome da campanha (só para você)</span>
        <input name="label" required maxLength={120} defaultValue={s?.label ?? ""} className="input w-full" placeholder="Ex.: Grupo de gestores de hospitais" /></label>
      <label className="block md:col-span-2"><span className="mb-1 block text-sm font-semibold text-(--forest)">Recado na abertura (opcional)</span>
        <textarea name="intro" maxLength={600} defaultValue={s?.intro ?? ""} className="input min-h-16 w-full" placeholder="Quem está convidando e por quê, em duas ou três linhas." /></label>
      <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Tipos de instituição (um por linha)</span>
        <textarea name="org_types" maxLength={800} defaultValue={s?.orgTypes ?? defaults.orgTypes} className="input min-h-28 w-full" /></label>
      <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Faixas de porte (uma por linha)</span>
        <textarea name="org_sizes" maxLength={600} defaultValue={s?.orgSizes ?? defaults.orgSizes} className="input min-h-28 w-full" /></label>
      <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" name="ask_region" defaultChecked={s ? s.askRegion : true} />Perguntar o estado (opcional para quem responde)</label>
    </div>
  );
}

/** Aba "Pesquisa por link": campanhas, andamento de cada uma, respostas recebidas e contatos de quem topou conversar. */
export function SurveyCampaigns({ segmentId, segmentName, surveys, responses, contacts, cardCount, conceptCount, answered }: {
  segmentId: string; segmentName: string; surveys: SurveyRow[]; responses: InterviewRow[]; contacts: SurveyContactRow[]; cardCount: number; conceptCount: number;
  /** por resposta: cartões posicionados e combinações reagidas */ answered: Map<string, { cards: number; concepts: number }>;
}) {
  const defaults = defaultSurveyOptions(segmentName);
  const label = new Map(surveys.map((s) => [s.id, s.label]));
  const count = (id: string, done?: boolean) => responses.filter((r) => r.surveyId === id && (done === undefined || (r.status === "concluida") === done)).length;

  return (
    <div className="space-y-6">
      <Notice tone="info">Uma campanha é um link público (sem login) para um grupo responder sozinho: situações que acontecem na instituição, o que mais pesa e as combinações. Cada resposta guarda só o perfil (cargo, tipo, porte, estado), sem nome. As respostas entram na validação ao serem enviadas e ficam separadas das entrevistas.</Notice>
      {(cardCount === 0 || conceptCount === 0) && <Notice tone="warn">{cardCount === 0 ? "Sem cartões de dor ativos, a pesquisa não abre." : "Sem combinações ativas, a pesquisa só pergunta pelas dores."}</Notice>}

      <form action={saveSurveyForm} className="card">
        <input type="hidden" name="segment_id" value={segmentId} />
        <h2 className="mb-1 text-lg">Nova campanha</h2>
        <p className="mb-3 text-sm text-(--ink-3)">Crie uma por grupo ou canal (por exemplo, uma associação ou uma comunidade). Assim você sabe de onde veio cada resposta sem identificar ninguém.</p>
        <CampaignFields defaults={defaults} />
        <div className="mt-3"><SubmitButton className="btn btn-primary" pendingLabel="Criando…"><Icon name="add" size={18} />Criar campanha e gerar o link</SubmitButton></div>
      </form>

      {surveys.length === 0 ? (
        <p className="rounded-xl border border-dashed border-(--line-strong) p-6 text-(--ink-3)">Nenhuma campanha ainda.</p>
      ) : (
        <div className="grid gap-4">
          {surveys.map((s) => (
            <article key={s.id} className="card space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="flex-1 text-lg">{s.label}</h3>
                <span className={`badge ${s.status === "aberta" ? "bg-(--brand) text-white" : "bg-(--line) text-(--ink-2)"}`}>{SURVEY_STATUS_LABEL[s.status]}</span>
              </div>
              <p className="text-sm text-(--ink-3)">Criada em {brDate(s.createdAt)} · {count(s.id, true)} enviada{count(s.id, true) === 1 ? "" : "s"} · {count(s.id, false)} em andamento</p>
              <CopyLink path={surveyPath(s.token)} />
              <div className="flex flex-wrap gap-2">
                <form action={setSurveyStatusForm}>
                  <input type="hidden" name="segment_id" value={segmentId} /><input type="hidden" name="id" value={s.id} /><input type="hidden" name="open" value={s.status === "aberta" ? "0" : "1"} />
                  {s.status === "aberta"
                    ? <ConfirmSubmit className="btn btn-sm" title="Encerrar a campanha?" message="O link deixa de aceitar respostas. O que já foi enviado continua nos resultados. Você pode reabrir depois." confirmLabel="Encerrar">Encerrar</ConfirmSubmit>
                    : <SubmitButton className="btn btn-sm" pendingLabel="Reabrindo…">Reabrir</SubmitButton>}
                </form>
              </div>
              <details className="rounded-xl border border-(--line) p-3">
                <summary className="cursor-pointer text-sm font-semibold text-(--forest)">Editar campanha</summary>
                <form action={saveSurveyForm} className="mt-3">
                  <input type="hidden" name="segment_id" value={segmentId} /><input type="hidden" name="id" value={s.id} />
                  <CampaignFields s={s} defaults={defaults} />
                  <div className="mt-3"><SubmitButton className="btn btn-primary btn-sm" pendingLabel="Salvando…">Salvar</SubmitButton></div>
                </form>
              </details>
            </article>
          ))}
        </div>
      )}

      {responses.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg">Respostas recebidas ({responses.length})</h2>
          <div className="card overflow-x-auto !p-0">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-(--line) text-left text-(--ink-3)"><th className="px-4 py-2.5">Data</th><th className="px-4 py-2.5">Campanha</th><th className="px-4 py-2.5">Perfil</th><th className="px-4 py-2.5">Cartões</th><th className="px-4 py-2.5">Combinações</th><th className="px-4 py-2.5">Situação</th><th className="px-4 py-2.5"><span className="sr-only">Ações</span></th></tr></thead>
              <tbody>
                {responses.map((r) => (
                  <tr key={r.id} className="border-b border-(--line) last:border-0">
                    <td className="px-4 py-2.5 tabular-nums">{brDate(r.createdAt)}</td>
                    <td className="px-4 py-2.5">{label.get(r.surveyId ?? "") ?? "—"}</td>
                    <td className="px-4 py-2.5">{[r.role, r.orgType, r.orgSize, r.region].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="px-4 py-2.5 tabular-nums">{answered.get(r.id)?.cards ?? 0} / {cardCount}</td>
                    <td className="px-4 py-2.5 tabular-nums">{answered.get(r.id)?.concepts ?? 0} / {conceptCount}</td>
                    <td className="px-4 py-2.5"><span className={`badge ${r.status === "concluida" ? "bg-(--brand) text-white" : "bg-amber-100 text-amber-900"}`}>{r.status === "concluida" ? "Enviada" : "Em andamento"}</span></td>
                    <td className="px-4 py-2.5">
                      <form action={deleteInterview} className="flex justify-end"><input type="hidden" name="segment_id" value={segmentId} /><input type="hidden" name="interview_id" value={r.id} /><input type="hidden" name="tab" value="pesquisa" />
                        <ConfirmSubmit className="btn btn-sm btn-ghost btn-danger" danger title="Apagar a resposta?" message="Use para tirar resposta de teste ou lixo. A resposta e o que ela contém serão apagados. Não dá para desfazer." confirmLabel="Apagar"><Icon name="delete" size={14} />Apagar</ConfirmSubmit></form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {contacts.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg">Contatos deixados ({contacts.length})</h2>
          <p className="mb-2 text-sm text-(--ink-3)">Quem topou receber o resultado ou conversar. Sem ligação com as respostas. Apague depois de usar.</p>
          <div className="card overflow-x-auto !p-0">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-(--line) text-left text-(--ink-3)"><th className="px-4 py-2.5">Contato</th><th className="px-4 py-2.5">Campanha</th><th className="px-4 py-2.5">Quer</th><th className="px-4 py-2.5">Data</th><th className="px-4 py-2.5"><span className="sr-only">Ações</span></th></tr></thead>
              <tbody>
                {contacts.map((c) => (
                  <tr key={c.id} className="border-b border-(--line) last:border-0">
                    <td className="px-4 py-2.5">{c.contact}</td>
                    <td className="px-4 py-2.5">{label.get(c.surveyId) ?? "—"}</td>
                    <td className="px-4 py-2.5">{[c.wantsResult && "o resultado", c.wantsTalk && "uma conversa"].filter(Boolean).join(" e ") || "—"}</td>
                    <td className="px-4 py-2.5 tabular-nums">{brDate(c.createdAt)}</td>
                    <td className="px-4 py-2.5"><form action={deleteSurveyContactForm} className="flex justify-end"><input type="hidden" name="segment_id" value={segmentId} /><input type="hidden" name="id" value={c.id} />
                      <ConfirmSubmit className="btn btn-sm btn-ghost btn-danger" danger title="Apagar o contato?" message="O contato será apagado. Não dá para desfazer." confirmLabel="Apagar"><Icon name="delete" size={14} />Apagar</ConfirmSubmit></form></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
