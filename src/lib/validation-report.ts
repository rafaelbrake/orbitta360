import {
  BUDGET_SOURCES, BUDGET_SOURCE_LABEL, BUY_MODE_LABEL, BUY_MODES, GOAL, MAKES_SENSE, MAKES_SENSE_LABEL, PRICING_MODELS, PRICING_MODEL_LABEL, SAME_DECIDER, SAME_DECIDER_LABEL, TOP, quoteLines, topCards, type CardStat, type ConceptStat, type ProfileGroup,
} from "@/lib/validation";
import type { CardRow, ConceptRow, InterviewRow } from "@/lib/validation-data";

const cell = (t: string) => t.replace(/\|/g, "/").replace(/\n/g, " ");
const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");

/**
 * Relatório dos resultados em Markdown, para levar ao marketing e às vendas: o que o cliente sente, em que ordem,
 * como reagiu às combinações, que nomes preferiu e o que disse com as próprias palavras. Só entrevistas concluídas; sem nome de cliente.
 */
export function buildReport(input: {
  segmentName: string; generatedOn: string; interviews: InterviewRow[]; cards: CardRow[]; concepts: ConceptRow[]; cardStats: CardStat[]; conceptStats: ConceptStat[];
  /** quais respostas entram: só entrevistas (padrão), só a pesquisa por link ou as duas */
  origem?: "entrevistas" | "pesquisa" | "todas";
  /** cruzamentos por perfil (tipo de instituição, porte, estado) */
  profiles?: { title: string; groups: ProfileGroup[] }[];
  /** dores que o cliente acrescentou no cartão em branco (sem nome de ninguém) e o número de indicações feitas */
  suggested?: { text: string; where: string; who: string }[];
  referrals?: { pessoas: number; grupos: number };
}): string {
  const { segmentName, generatedOn, interviews, cards, concepts, cardStats, conceptStats, origem = "entrevistas", profiles = [], suggested = [], referrals } = input;
  const n = interviews.length;
  const L: string[] = [];
  const unit = origem === "pesquisa" ? { one: "resposta enviada", many: "respostas enviadas" } : origem === "todas" ? { one: "resposta (entrevista ou pesquisa)", many: "respostas (entrevistas e pesquisa)" } : { one: "entrevista concluída", many: "entrevistas concluídas" };
  L.push(`# Validação com clientes: ${segmentName}`, "", `_Uso interno · ${generatedOn} · ${n} ${n === 1 ? unit.one : unit.many}_`, "");
  if (n === 0) return [...L, origem === "pesquisa" ? "Nenhuma resposta enviada ainda." : "Nenhuma entrevista concluída ainda.", ""].join("\n");

  const who = new Map<string, number>();
  for (const i of interviews) { const k = [i.role, i.orgType].filter(Boolean).join(", ") || "sem cargo informado"; who.set(k, (who.get(k) ?? 0) + 1); }
  L.push("## Quem foi ouvido", "", ...[...who].map(([k, c]) => `- ${k}: ${c}`), "");

  const text = new Map(cards.map((c) => [c.id, c]));
  const ranked = [...cardStats].filter((s) => s.answered > 0).sort((a, b) => b.top - a.top || b.acontece - a.acontece || (a.meanRank ?? 99) - (b.meanRank ?? 99));
  L.push("## Dores: o que acontece e o que mais pesa", "", `Entre os que mais pesam = posição 1 a ${TOP} na ordem de importância do cliente.`, "",
    "| Cartão | Acontece | Não acontece | Não sei | Entre os que mais pesam | Posição média |", "|---|---|---|---|---|---|");
  for (const s of ranked) L.push(`| ${cell(text.get(s.cardId)?.text ?? "")} | ${s.acontece} (${pct(s.acontece, s.answered)}) | ${s.naoAcontece} | ${s.naoSei} | ${s.top} | ${s.meanRank === null ? "—" : s.meanRank.toFixed(1)} |`);
  L.push("");
  const comments = ranked.filter((s) => s.comments.length);
  if (comments.length) {
    L.push("### O que o cliente comentou ao posicionar", "");
    for (const s of comments) { L.push(`**${cell(text.get(s.cardId)?.text ?? "")}**`, "", ...s.comments.map((c) => `- ${c}`), ""); }
  }

  const tested = conceptStats.filter((s) => s.reactions > 0);
  if (tested.length) {
    const byId = new Map(concepts.map((c) => [c.id, c]));
    L.push("## Combinações (jogadas)", "");
    for (const s of tested) {
      const c = byId.get(s.conceptId);
      L.push(`### ${c?.title ?? "Combinação"}`, "", `Testada em ${s.reactions} entrevista${s.reactions === 1 ? "" : "s"}.`, "",
        `- Faz sentido: ${MAKES_SENSE.map((k) => `${MAKES_SENSE_LABEL[k]} ${s.sense[k]}`).join(" · ")}`,
        `- Compraria: ${BUY_MODES.map((k) => `${BUY_MODE_LABEL[k]} ${s.buy[k]}`).join(" · ")}`);
      if (s.same.mesma + s.same.diferentes + s.same.nao_sei > 0) L.push(`- Quem decide: ${SAME_DECIDER.map((k) => `${SAME_DECIDER_LABEL[k]} ${s.same[k]}`).join(" · ")}`);
      const parts = Object.entries(s.offers);
      if (parts.length) {
        L.push("- Por oferta:");
        for (const [offerId, o] of parts) {
          const of = c?.offers.find((x) => x.offerId === offerId);
          L.push(`  - ${of ? of.label.trim() || of.name : "Oferta"}: faz sentido ${o.fazSentido} · tiraria ${o.tirar} · não sei ${o.naoSei}${o.deciders.length ? ` · decide: ${o.deciders.join("; ")}` : ""}${o.notes.length ? ` · comentários: ${o.notes.join("; ")}` : ""}`);
        }
      }
      if (PRICING_MODELS.some((k) => s.pricing[k] > 0)) L.push(`- Melhor forma de contratar: ${PRICING_MODELS.filter((k) => s.pricing[k] > 0).map((k) => `${PRICING_MODEL_LABEL[k]} ${s.pricing[k]}`).join(" · ")}`);
      if (BUDGET_SOURCES.some((k) => s.budget[k] > 0)) L.push(`- De onde sairia o orçamento: ${BUDGET_SOURCES.filter((k) => s.budget[k] > 0).map((k) => `${BUDGET_SOURCE_LABEL[k]} ${s.budget[k]}`).join(" · ")}`);
      if (s.dependsOn.length) L.push(`- Depende de: ${s.dependsOn.map((x) => `“${x}”`).join(" · ")}`);
      if (s.accelerators.length) L.push(`- O que aceleraria o fechamento: ${s.accelerators.map((x) => `“${x}”`).join(" · ")}`);
      const votes = Object.entries(s.nameVotes).sort((a, b) => b[1] - a[1]);
      if (votes.length) L.push(`- Nome preferido: ${votes.map(([name, v]) => `${name} (${v})`).join(" · ")}`);
      if (s.ownNames.length) L.push(`- Como o cliente chamaria: ${s.ownNames.map((x) => `“${x}”`).join(", ")}`);
      if (s.buyers.length) L.push(`- Quem compraria: ${s.buyers.join("; ")}`);
      if (s.missing.length) L.push(`- O que falta ou sobra: ${s.missing.join("; ")}`);
      if (s.barriers.length) L.push(`- O que impediria: ${s.barriers.join("; ")}`);
      L.push("");
    }
  }

  const text2 = new Map(cards.map((c) => [c.id, c.text]));
  for (const p of profiles.filter((x) => x.groups.length > 1 || (x.groups.length === 1 && x.groups[0].key !== "Não informado"))) {
    L.push(`## ${p.title}`, "", "| Grupo | Respostas | O que mais pesa (entre os que mais pesam · acontece/respondeu) |", "|---|---|---|");
    for (const g of p.groups) L.push(`| ${cell(g.key)} | ${g.interviewIds.length} | ${topCards(g.cards).map((s) => `${cell(text2.get(s.cardId) ?? "")} (${s.top} · ${s.acontece}/${s.answered})`).join("<br>") || "—"} |`);
    L.push("");
    if (p.groups.some((g) => g.interviewIds.length < GOAL)) L.push("_Grupos com poucas respostas mostram uma tendência, não um resultado._", "");
  }
  const missingPains = interviews.filter((i) => i.source === "pesquisa" && i.openNotes.trim()).map((i) => `${i.openNotes.trim().replace(/\n+/g, " ")}${[i.role, i.orgType].filter(Boolean).length ? ` (${[i.role, i.orgType].filter(Boolean).join(", ")})` : ""}`);
  if (missingPains.length) L.push("## Dores que não estavam nos cartões", "", ...missingPains.map((m) => `- ${m}`), "");

  if (suggested.length) L.push("## Dores sugeridas pelos clientes (cartão em branco)", "", ...suggested.map((x) => `- ${x.text} (${[x.who, x.where].filter(Boolean).join("; ")})`), "");

  const quotes = interviews.flatMap((i) => quoteLines(i.quotes).map((q) => ({ q, who: [i.role, i.orgType].filter(Boolean).join(", ") })));
  if (quotes.length) L.push("## Nas palavras do cliente", "", ...quotes.map((x) => `- “${x.q}”${x.who ? ` (${x.who})` : ""}`), "");
  const follow = interviews.map((i) => i.followUp.trim()).filter(Boolean);
  if (follow.length) L.push("## Retornos combinados", "", ...follow.map((f) => `- ${f.replace(/\n/g, " ")}`), "");
  if (referrals && referrals.pessoas + referrals.grupos > 0) L.push("## Indicações", "", `${referrals.pessoas} pessoa${referrals.pessoas === 1 ? "" : "s"} a ouvir e ${referrals.grupos} grupo${referrals.grupos === 1 ? "" : "s"} para a pesquisa por link (nomes e contatos ficam só na plataforma).`, "");
  return L.join("\n");
}
