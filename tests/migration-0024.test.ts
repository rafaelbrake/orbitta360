import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const dir = path.join(__dirname, "../supabase/migrations");

async function database() {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;
  `);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(path.join(dir, f), "utf8"));
  const seg = (await db.query<{ id: string }>("insert into segments (name) values ('Saúde') returning id")).rows[0].id;
  const iv = (await db.query<{ id: string }>("insert into validation_interviews (segment_id) values ($1) returning id", [seg])).rows[0].id;
  return { db, seg, iv };
}

describe("migration 0024: cartão em branco, indicações e modelo comercial", () => {
  it("o cartão do cliente fica preso à entrevista e inativo; promover o solta; apagar a entrevista leva o cartão junto", async () => {
    const { db, seg, iv } = await database();
    await db.query("insert into validation_cards (segment_id, text) values ($1, 'Cartão do segmento')", [seg]);
    await expect(db.query("insert into validation_cards (segment_id, interview_id, text, active) values ($1, $2, 'ativo demais', true)", [seg, iv])).rejects.toThrow();
    const card = (await db.query<{ id: string }>("insert into validation_cards (segment_id, interview_id, text, active) values ($1, $2, 'Dor citada', false) returning id", [seg, iv])).rows[0].id;
    await db.query("insert into validation_answers (interview_id, card_id, position, rank) values ($1, $2, 'acontece', 1)", [iv, card]);

    // as listas do segmento (interview_id nulo) não veem o cartão do cliente
    expect((await db.query("select id from validation_cards where segment_id = $1 and interview_id is null", [seg])).rows).toHaveLength(1);

    await db.query("update validation_cards set interview_id = null, active = true where id = $1", [card]);
    expect((await db.query("select id from validation_cards where segment_id = $1 and interview_id is null", [seg])).rows).toHaveLength(2);

    const other = (await db.query<{ id: string }>("insert into validation_cards (segment_id, interview_id, text, active) values ($1, $2, 'Outra', false) returning id", [seg, iv])).rows[0].id;
    await db.query("delete from validation_interviews where id = $1", [iv]);
    expect((await db.query("select id from validation_cards where id = $1", [other])).rows).toHaveLength(0);
    expect((await db.query("select id from validation_cards where id = $1", [card])).rows).toHaveLength(1); // promovido: fica
  });

  it("modelo comercial: só valores conhecidos e a cobertura conta reações com resposta", async () => {
    const { db, seg, iv } = await database();
    const k1 = (await db.query<{ id: string }>("insert into validation_concepts (segment_id, title) values ($1, 'A') returning id", [seg])).rows[0].id;
    const k2 = (await db.query<{ id: string }>("insert into validation_concepts (segment_id, title) values ($1, 'B') returning id", [seg])).rows[0].id;
    await db.query("insert into validation_reactions (interview_id, concept_id, makes_sense, pricing_models, budget_sources, depends_on, accelerator) values ($1, $2, 'sim', '{assinatura,projeto}', '{ti,negocio}', 'depende da cobrança', 'piloto')", [iv, k1]);
    await expect(db.query("insert into validation_reactions (interview_id, concept_id, pricing_models) values ($1, $2, '{barato}')", [iv, k2])).rejects.toThrow();
    await db.query("insert into validation_reactions (interview_id, concept_id) values ($1, $2)", [iv, k2]); // sem resposta: não conta
    const cov = (await db.query<{ concept_id: string; reactions: string }>("select * from validation_concept_coverage($1)", [seg])).rows;
    expect(cov.map((r) => [r.concept_id, Number(r.reactions)])).toEqual([[k1, 1]]);
  });

  it("indicações: pessoa ou grupo, com nome; a entrevista apagada deixa a indicação (sem origem)", async () => {
    const { db, seg, iv } = await database();
    await db.query("insert into validation_referrals (segment_id, interview_id, kind, name, contact, may_cite) values ($1, $2, 'pessoa', 'Maria', 'maria@exemplo.com', true)", [seg, iv]);
    await db.query("insert into validation_referrals (segment_id, interview_id, kind, name) values ($1, $2, 'grupo', 'Associação de hospitais')", [seg, iv]);
    await expect(db.query("insert into validation_referrals (segment_id, kind, name) values ($1, 'empresa', 'x')", [seg])).rejects.toThrow();
    await expect(db.query("insert into validation_referrals (segment_id, kind, name) values ($1, 'pessoa', '  ')", [seg])).rejects.toThrow();
    await db.query("delete from validation_interviews where id = $1", [iv]);
    const rows = (await db.query<{ interview_id: string | null; status: string }>("select interview_id, status from validation_referrals")).rows;
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.interview_id === null && r.status === "indicada")).toBe(true);
  });
});
