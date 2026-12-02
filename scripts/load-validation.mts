/**
 * Carrega o material da validação com clientes de um segmento: cartões de dor, combinações (com nomes candidatos)
 * e as hipóteses de dor para o líder revisar (padrão: exports/validacao-saude.json, que fica FORA do git).
 *
 *   npx tsx scripts/load-validation.mts                      simula: mostra o que seria gravado, sem gravar nada
 *   npx tsx scripts/load-validation.mts --confirm            grava
 *   npx tsx scripts/load-validation.mts --arquivo outro.json
 *
 * Pode rodar de novo sem duplicar: cartões e combinações são reconhecidos pelo texto/título e atualizados;
 * nas revisões só o rascunho da hipótese é gravado (a situação e o texto do líder nunca são sobrescritos).
 * Formato: { segmento, cartoes: [{ n, text, roles, sources }], combinacoes: [{ card (n), title, forWhom, problem, howPoints[], changes, names[] }],
 *            revisoes: [{ bu, oferta, draft }] }
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { adminClient, must, root } from "./_client.mjs";

const args = process.argv.slice(2);
const confirm = args.includes("--confirm");
const file = path.resolve(root, args.includes("--arquivo") ? args[args.indexOf("--arquivo") + 1] : "exports/validacao-saude.json");
if (!existsSync(file)) { console.error(`Arquivo não encontrado: ${file}`); process.exit(1); }

interface Card { n: number; text: string; roles?: string; sources?: string }
interface Concept { card?: number; title: string; forWhom?: string; problem?: string; howPoints?: string[]; changes?: string; names?: string[] }
interface Review { bu: string; oferta: string; draft: string }
const raw = JSON.parse(readFileSync(file, "utf8")) as { segmento: string; cartoes: Card[]; combinacoes: Concept[]; revisoes: Review[] };
if (!raw.segmento || !Array.isArray(raw.cartoes) || !Array.isArray(raw.combinacoes) || !Array.isArray(raw.revisoes)) { console.error("Arquivo fora do formato esperado."); process.exit(1); }

const { supabase } = adminClient();
type Row = Record<string, unknown>;

const segments = must(await supabase.from("segments").select("id,name"), "ler segmentos") as Row[];
const segment = segments.find((s) => String(s.name).toLowerCase() === raw.segmento.toLowerCase());
if (!segment) { console.error(`Segmento não encontrado: ${raw.segmento}. Existem: ${segments.map((s) => s.name).join(", ")}`); process.exit(1); }
const segmentId = segment.id as string;

const probe = await supabase.from("validation_cards").select("id").limit(1);
if (probe.error) {
  console.error(`As tabelas da validação não estão disponíveis: aplique a migração 0020 no Supabase. (${probe.error.message})`);
  process.exit(1);
}

const rows = async (q: PromiseLike<{ data: unknown; error: { message: string } | null }>, what: string) => must(await q, what) as Row[];
const [cardsDb, conceptsDb, bus, offers] = await Promise.all([
  rows(supabase.from("validation_cards").select("id,sort,text").eq("segment_id", segmentId), "ler cartões"),
  rows(supabase.from("validation_concepts").select("id,sort,title").eq("segment_id", segmentId), "ler combinações"),
  rows(supabase.from("bus").select("id,code"), "ler BUs"),
  rows(supabase.from("offers").select("id,name,bu_id"), "ler ofertas"),
]);

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();
const cardByText = new Map(cardsDb.map((c) => [norm(c.text), c]));
const conceptByTitle = new Map(conceptsDb.map((c) => [norm(c.title), c]));
const buCode = new Map(bus.map((b) => [b.id as string, b.code as string]));
const offerKey = new Map(offers.map((o) => [`${buCode.get(o.bu_id as string)}|${norm(o.name)}`, o.id as string]));

const problems: string[] = [];
const sorted = [...raw.cartoes].sort((a, b) => a.n - b.n);
const cardPlan = sorted.map((c, i) => ({ ...c, existing: cardByText.get(norm(c.text)), sort: i + 1 }));
const conceptPlan = raw.combinacoes.map((c, i) => ({ ...c, existing: conceptByTitle.get(norm(c.title)), sort: i + 1 }));
const reviewPlan: { offerId: string; draft: string; label: string }[] = [];
for (const c of raw.combinacoes) if (c.card !== undefined && !sorted.some((x) => x.n === c.card)) problems.push(`combinação “${c.title}”: o cartão ${c.card} não existe no arquivo`);
for (const r of raw.revisoes) {
  const offerId = offerKey.get(`${r.bu}|${norm(r.oferta)}`);
  if (!offerId) problems.push(`revisão: oferta não encontrada (${r.bu} · ${r.oferta})`);
  else reviewPlan.push({ offerId, draft: r.draft, label: `${r.bu} · ${r.oferta}` });
}

console.log(`Arquivo: ${path.relative(root, file)} · segmento ${raw.segmento}`);
console.log(`Cartões: ${cardPlan.filter((c) => !c.existing).length} novos, ${cardPlan.filter((c) => c.existing).length} já existem (serão atualizados)`);
console.log(`Combinações: ${conceptPlan.filter((c) => !c.existing).length} novas, ${conceptPlan.filter((c) => c.existing).length} já existem (serão atualizadas)`);
console.log(`Hipóteses de dor para revisar: ${reviewPlan.length}`);
if (problems.length) { console.error("\nProblemas encontrados (nada foi gravado):"); for (const p of problems) console.error(" - " + p); process.exit(1); }
if (!confirm) { console.log("\nSimulação: nada foi gravado. Para gravar, rode de novo com --confirm."); process.exit(0); }

const idByN = new Map<number, string>();
for (const c of cardPlan) {
  const row = { segment_id: segmentId, sort: c.sort, text: c.text.trim(), roles: c.roles ?? "", sources: c.sources ?? "", active: true };
  if (c.existing) {
    must(await supabase.from("validation_cards").update({ sort: row.sort, roles: row.roles, sources: row.sources }).eq("id", c.existing.id as string).select("id"), `atualizar cartão ${c.n}`);
    idByN.set(c.n, c.existing.id as string);
  } else {
    const ins = must(await supabase.from("validation_cards").insert(row).select("id"), `criar cartão ${c.n}`) as Row[];
    idByN.set(c.n, ins[0].id as string);
  }
}
for (const c of conceptPlan) {
  const row = {
    segment_id: segmentId, sort: c.sort, card_id: c.card !== undefined ? idByN.get(c.card) ?? null : null, title: c.title.trim(),
    for_whom: c.forWhom ?? "", problem: c.problem ?? "", how_points: (c.howPoints ?? []).join("\n"), changes: c.changes ?? "", names: (c.names ?? []).slice(0, 4), active: true,
  };
  if (c.existing) must(await supabase.from("validation_concepts").update(row).eq("id", c.existing.id as string).select("id"), `atualizar combinação ${c.title}`);
  else must(await supabase.from("validation_concepts").insert(row).select("id"), `criar combinação ${c.title}`);
}
for (let i = 0; i < reviewPlan.length; i += 100) {
  const chunk = reviewPlan.slice(i, i + 100).map((r) => ({ segment_id: segmentId, offer_id: r.offerId, draft: r.draft }));
  must(await supabase.from("validation_reviews").upsert(chunk, { onConflict: "segment_id,offer_id" }).select("offer_id"), "gravar hipóteses");
}
console.log(`\nPronto: ${cardPlan.length} cartões, ${conceptPlan.length} combinações e ${reviewPlan.length} hipóteses gravados.`);
