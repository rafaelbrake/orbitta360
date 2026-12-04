"use client";

import { useState } from "react";
import { addReferral, removeReferral, type ReferralInput } from "@/app/actions/validation";
import { Icon } from "@/components/Icon";
import { REFERRAL_KINDS, REFERRAL_KIND_LABEL, type ReferralKind } from "@/lib/validation";
import type { ReferralRow } from "@/lib/validation-data";

const blank = (kind: ReferralKind): ReferralInput => ({ kind, name: "", role: "", org: "", contact: "", note: "", mayCite: false });

/**
 * Fim da entrevista: quem mais ouvir (pessoa, com contato) e grupos de profissionais para a pesquisa por link.
 * Cada indicação é gravada na hora; o líder acompanha todas na aba "Indicações" do segmento.
 */
export function ReferralsPanel({ interviewId, initial }: { interviewId: string; initial: ReferralRow[] }) {
  const [list, setList] = useState(initial);
  const [form, setForm] = useState<ReferralInput | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!form || busy) return;
    setBusy(true); setError(null);
    try {
      const r = await addReferral(interviewId, form);
      if (!r.ok) { setError(r.error); return; }
      setList((l) => [...l, { id: r.id as string, interviewId, ...form, status: "indicada", createdAt: new Date().toISOString() }]);
      setForm(null);
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true); setError(null);
    try {
      const r = await removeReferral(interviewId, id);
      if (r.ok) setList((l) => l.filter((x) => x.id !== id)); else setError(r.error);
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  const set = (patch: Partial<ReferralInput>) => setForm((f) => (f ? { ...f, ...patch } : f));
  const pessoa = form?.kind === "pessoa";

  return (
    <section className="card space-y-3">
      <div>
        <h2>Indicações</h2>
        <p className="text-sm text-(--ink-3)">Quem mais ouvir (da empresa, de outra área ou do time dele) e grupos de profissionais para a pesquisa por link. Aqui o nome e o contato são guardados, separados das respostas.</p>
      </div>
      {list.length > 0 && (
        <ul className="m-0 grid gap-2 pl-0">
          {list.map((r) => (
            <li key={r.id} className="flex list-none items-start gap-2 rounded-lg border border-(--line) bg-white px-3 py-2 text-sm">
              <span className="badge bg-(--brand-100) text-(--brand-800)">{REFERRAL_KIND_LABEL[r.kind]}</span>
              <span className="min-w-0 flex-1">
                <b>{r.name}</b>{[r.role, r.org].filter(Boolean).length > 0 && <span className="text-(--ink-2)"> · {[r.role, r.org].filter(Boolean).join(" · ")}</span>}
                {r.contact && <span className="block text-(--ink-2)">{r.contact}</span>}
                {r.note && <span className="block text-(--ink-3)">{r.note}</span>}
                {r.kind === "pessoa" && <span className="block text-xs text-(--ink-3)">{r.mayCite ? "Pode dizer que foi indicada por esta entrevista." : "Não citar quem indicou."}</span>}
              </span>
              <button type="button" className="btn btn-sm btn-ghost" disabled={busy} aria-label={`Remover a indicação: ${r.name}`} onClick={() => remove(r.id)}><Icon name="delete" size={14} />Remover</button>
            </li>
          ))}
        </ul>
      )}
      {form ? (
        <div className="space-y-2 rounded-xl border border-dashed border-(--line-strong) p-3">
          <div role="radiogroup" aria-label="Tipo de indicação" className="flex gap-2">
            {REFERRAL_KINDS.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={form.kind === k} onClick={() => setForm(blank(k))} className={`btn btn-sm ${form.kind === k ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>{k === "pessoa" ? "Pessoa a ouvir" : "Grupo para a pesquisa"}</button>
            ))}
          </div>
          <div className="grid gap-2 md:grid-cols-2">
            <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">{pessoa ? "Nome" : "Nome do grupo"}</span><input className="input w-full" maxLength={200} value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">{pessoa ? "Cargo ou área" : "Quem reúne ou administra"}</span><input className="input w-full" maxLength={200} value={form.role} onChange={(e) => set({ role: e.target.value })} /></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">{pessoa ? "Instituição" : "Canal (associação, comunidade, evento, grupo de mensagens)"}</span><input className="input w-full" maxLength={200} value={form.org} onChange={(e) => set({ org: e.target.value })} /></label>
            <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">{pessoa ? "E-mail ou telefone" : "Contato ou link"}</span><input className="input w-full" maxLength={300} value={form.contact} onChange={(e) => set({ contact: e.target.value })} /></label>
          </div>
          <label className="block"><span className="mb-1 block text-sm font-semibold text-(--forest)">Observação</span><input className="input w-full" maxLength={600} value={form.note} onChange={(e) => set({ note: e.target.value })} placeholder={pessoa ? "Por que ouvir esta pessoa" : "Quantas pessoas, que perfil"} /></label>
          {pessoa && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.mayCite} onChange={(e) => set({ mayCite: e.target.checked })} />Pode dizer que foi indicada por este entrevistado</label>}
          {error && <p role="alert" className="text-sm font-semibold text-(--danger)">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary" disabled={busy || !form.name.trim()} onClick={save}><Icon name="check_circle" size={16} />{busy ? "Salvando…" : "Salvar indicação"}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => { setForm(null); setError(null); }}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn" onClick={() => setForm(blank("pessoa"))}><Icon name="add" size={16} />Indicar pessoa</button>
          <button type="button" className="btn" onClick={() => setForm(blank("grupo"))}><Icon name="add" size={16} />Indicar grupo</button>
        </div>
      )}
      {!form && error && <p role="alert" className="text-sm font-semibold text-(--danger)">{error}</p>}
    </section>
  );
}
