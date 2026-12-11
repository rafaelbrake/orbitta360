import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import bands from "../seed/bands.json";
import criteria from "../seed/criteria.json";

const dir = path.join(__dirname, "../supabase/migrations");
const U = {
  admin: "00000000-0000-0000-0000-0000000000a1",
  headITS: "00000000-0000-0000-0000-0000000000b1",
  headCYB: "00000000-0000-0000-0000-0000000000b2",
  leader: "00000000-0000-0000-0000-0000000000d1",
  inactive: "00000000-0000-0000-0000-0000000000b9",
};

let db: PGlite;
let seg: string, finalSeg: string, its: string, cyb: string, cloud: string, noc: string, soc: string;

/** Roda como o usuário, sob RLS (o mesmo que chamar a API do Supabase com o login dele). */
async function as<T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = []) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`);
  try { return (await db.query<T>(sql, params)).rows; } finally { await db.exec("reset role"); }
}
const one = async (sql: string, params: unknown[] = []) => (await db.query<{ id: string }>(sql, params)).rows[0].id;
const upsert = "insert into segment_pitches (segment_id, offer_id, pitch_abertura) values ($1, $2, $3) on conflict (segment_id, offer_id) do update set pitch_abertura = excluded.pitch_abertura returning offer_id";
const text = async (s: string, o: string) => (await db.query<{ pitch_abertura: string }>("select pitch_abertura from segment_pitches where segment_id = $1 and offer_id = $2", [s, o])).rows[0]?.pitch_abertura;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
  `);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(dir, f), "utf8"));

  for (const [name, id] of Object.entries(U)) await db.query("insert into auth.users (id, email) values ($1, $2)", [id, `${name}@exemplo.com`]);
  await db.query("update profiles set role = 'admin' where id = $1", [U.admin]);
  await db.query("update profiles set role = 'diretor' where id = $1", [U.leader]);
  await db.query("update profiles set active = false where id = $1", [U.inactive]);
  seg = await one("insert into segments (name, active) values ('Saúde', true) returning id");
  finalSeg = await one("insert into segments (name, active) values ('Varejo', true) returning id");
  its = await one("insert into bus (code, name) values ('ITS', 'IT Solutions') returning id");
  cyb = await one("insert into bus (code, name) values ('CYB', 'Cyber') returning id");
  cloud = await one("insert into offers (bu_id, name) values ($1, 'Cloud') returning id", [its]);
  noc = await one("insert into offers (bu_id, name) values ($1, 'NOC') returning id", [its]);
  soc = await one("insert into offers (bu_id, name) values ($1, 'SOC') returning id", [cyb]);
  const round = await one("select id from meeting_rounds order by position limit 1");
  await db.query("insert into meeting_round_bus (bu_id, round_id) values ($1, $3), ($2, $3)", [its, cyb, round]);
  for (const [u, b] of [[U.headITS, its], [U.headCYB, cyb], [U.inactive, its]]) await db.query("insert into user_bus (user_id, bu_id) values ($1, $2)", [u, b]);
  await db.query("insert into segment_leaders (segment_id, user_id) values ($1, $2)", [seg, U.leader]);
  await db.query("insert into round_priorities (segment_id, offer_id, round_id, level, note) values ($1, $2, $3, 'foco', 'anotação da reunião')", [seg, cloud, round]);
  await db.query("insert into round_priorities (segment_id, offer_id, round_id, level) values ($1, $2, $3, 'apoio')", [seg, noc, round]);
  await db.query("insert into round_priorities (segment_id, offer_id, round_id, level) values ($1, $2, $3, 'foco')", [seg, soc, round]);
  await db.query("insert into segment_pitches (segment_id, offer_id, pitch_abertura) values ($1, $2, 'texto do líder'), ($1, $3, 'texto do SOC'), ($4, $2, 'varejo final')", [seg, cloud, soc, finalSeg]);
  await db.query("insert into segment_strategies (segment_id, status) values ($1, 'final')", [finalSeg]);
  await db.query("insert into pitch_scores (segment_id, offer_id, content_hash, levels, evaluator) values ($1, $2, $4, '{}', 'Claude'), ($1, $3, $4, '{}', 'Claude')", [seg, cloud, soc, "a".repeat(64)]);
});

describe("migration 0025: o head revisa o pitch das ofertas da própria BU", () => {
  it("vê só os pitches e as notas das suas ofertas", async () => {
    const pitches = await as<{ offer_id: string }>(U.headITS, "select offer_id from segment_pitches");
    expect(new Set(pitches.map((p) => p.offer_id))).toEqual(new Set([cloud]));
    expect((await as<{ offer_id: string }>(U.headITS, "select offer_id from pitch_scores")).map((s) => s.offer_id)).toEqual([cloud]);
  });

  it("altera o texto da sua oferta e cria a versão do segmento quando ainda não existe", async () => {
    expect(await as(U.headITS, upsert, [seg, cloud, "revisado pelo head"])).toHaveLength(1);
    expect(await text(seg, cloud)).toBe("revisado pelo head");
    expect(await as(U.headITS, upsert, [seg, noc, "novo"])).toHaveLength(1);
    expect(await text(seg, noc)).toBe("novo");
  });

  it("não mexe em oferta de outra BU, nem apaga a versão do segmento", async () => {
    await expect(as(U.headITS, upsert, [seg, soc, "invadindo"])).rejects.toThrow();
    expect(await as(U.headITS, "update segment_pitches set pitch_abertura = 'x' where offer_id = $1 returning 1", [soc])).toHaveLength(0);
    expect(await as(U.headITS, "delete from segment_pitches where offer_id = $1 returning 1", [cloud])).toHaveLength(0);
    // nem "transfere" a própria linha para uma oferta alheia
    await expect(as(U.headITS, "update segment_pitches set offer_id = $1, segment_id = $2 where offer_id = $3 and segment_id = $4", [soc, finalSeg, cloud, seg])).rejects.toThrow();
    expect(await text(seg, soc)).toBe("texto do SOC");
  });

  it("segmento com versão final: lê, mas não altera", async () => {
    expect(await as(U.headITS, "select 1 from segment_pitches where segment_id = $1", [finalSeg])).toHaveLength(1);
    expect(await as(U.headITS, "update segment_pitches set pitch_abertura = 'x' where segment_id = $1 returning 1", [finalSeg])).toHaveLength(0);
    expect(await text(finalSeg, cloud)).toBe("varejo final");
  });

  it("período fechado bloqueia a revisão; o envio da BU não bloqueia", async () => {
    await db.query("insert into bu_submissions (bu_id, status) values ($1, 'submitted') on conflict (bu_id) do update set status = 'submitted'", [its]);
    expect(await as(U.headITS, upsert, [seg, cloud, "depois do envio"])).toHaveLength(1);
    await db.query("insert into settings (key, value) values ('period_open', 'false') on conflict (key) do update set value = 'false'");
    await expect(as(U.headITS, upsert, [seg, cloud, "fora do prazo"])).rejects.toThrow();
    await db.query("update settings set value = 'true' where key = 'period_open'");
    expect(await text(seg, cloud)).toBe("depois do envio");
  });

  it("head desativado não vê nada; o líder do segmento continua editando", async () => {
    expect(await as(U.inactive, "select 1 from segment_pitches")).toHaveLength(0);
    expect(await as(U.leader, upsert, [seg, cloud, "líder ajusta"])).toHaveLength(1);
  });

  it("a lista de Foco traz só os pares da BU, sem as anotações; outra BU não consulta", async () => {
    const mine = await as<Record<string, unknown>>(U.headITS, "select * from bu_focus_pitches($1)", [its]);
    expect(mine).toEqual([{ segment_id: seg, offer_id: cloud, segment_final: false }]);
    expect(await as(U.headCYB, "select * from bu_focus_pitches($1)", [its])).toHaveLength(0);
    expect(await as(U.admin, "select * from bu_focus_pitches($1)", [its])).toHaveLength(1);
    expect(await as(U.headITS, "select * from round_priorities")).toHaveLength(0);
  });
});

describe("migration 0026: aba Apoio, só com classificação Alta ou Potencial", () => {
  it("traz o Apoio bem classificado da BU; o fraco, o Foco e as outras BUs ficam de fora", async () => {
    for (const c of criteria) await db.query("insert into criteria (id,name,question,weight,rubric) values ($1,$2,$3,$4,$5)", [c.id, c.name, c.question, c.weight, JSON.stringify(c.rubric)]);
    for (const b of bands) await db.query("insert into class_bands (id,code,label,min_score,max_score,direction,sort) values ($1,$2,$3,$4,$5,$6,$7)", [b.id, b.code, b.label, b.min_score, b.max_score, b.direction, b.sort]);
    const round = await one("select id from meeting_rounds order by position limit 1");
    const fraca = await one("insert into offers (bu_id, name) values ($1, 'Fraca') returning id", [its]);
    await db.query("insert into round_priorities (segment_id, offer_id, round_id, level) values ($1, $2, $3, 'apoio')", [seg, fraca, round]);
    // NOC já está em Apoio; Cloud está em Foco
    for (const [offer, n] of [[noc, 5], [fraca, 1], [cloud, 5]] as const)
      await db.query("insert into evaluations (offer_id, segment_id, n1, n2, n3, n4, n5) values ($1, $2, $3, $3, $3, $3, $3)", [offer, seg, n]);

    expect(await as(U.headITS, "select * from bu_support_pitches($1)", [its])).toEqual([{ segment_id: seg, offer_id: noc, segment_final: false }]);
    expect(await as(U.headCYB, "select * from bu_support_pitches($1)", [its])).toHaveLength(0);
  });
});
