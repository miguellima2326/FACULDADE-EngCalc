/** Testes de aceitação — spec 015, F6 (memorial descritivo). */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { once } from "node:events";
import { readdirSync, readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { DATA, calculate, stepsText } from "@engcalc/core";
import { BadRequest } from "../src/explain.js";
import { FALLBACK, cleanItems, memorialMessages, parseMemorial, writeMemorial } from "../src/memorial.js";

const example = (a: string, id: string) => (DATA as any)[a].calcs.find((c: any) => c.id === id).example;
/** Item como o front salva no projeto: entradas e relatório com o passo a passo. */
function saved(a: string, id: string, over: Record<string, unknown> = {}) {
  const calc = (DATA as any)[a].calcs.find((c: any) => c.id === id);
  const r: any = calculate(a, id, { ...example(a, id), ...over });
  return { calcName: calc.name, inputs: [{ label: "vão livre L", value: "6", unit: "m" }], report: `${r.multi ? r.val : `${calc.result}: ${r.val}`}\n${stepsText(r.steps ?? [])}` };
}
const viga = saved("civil", "concreto"), cabo = saved("eletrica", "cabo_bt", { Iz: 300 });
const GOOD = { objeto: "Dimensionamento de viga e cabos.", criterios: "Normas e premissas indicadas nos relatórios.", consideracoes: "Revisar e assinar." };
const good = () => JSON.stringify(GOOD);

function fake(answer: string | string[]) {
  const sent: string[] = [], answers = [answer].flat();
  const db = { query: async () => ({ rows: [{ id: 1, minute: 0, daily: 0, global: 0, memorial: 0 }] }) };
  const f = (async (_: unknown, init: any) => { sent.push(init.body); const content = answers[Math.min(sent.length - 1, answers.length - 1)]; return Response.json({ choices: [{ finish_reason: "stop", message: { content } }] }); }) as typeof fetch;
  return { sent, deps: { db, fetch: f, env: { AI_ENABLED: "true", AI_BASE_URL: "http://x/v1", AI_API_KEY: "k" } } };
}

test("F6: prompt leva só os resultados (sem passo a passo), numerados, e pede JSON", () => {
  const [sys, user] = memorialMessages(cleanItems([viga, cabo]));
  assert.match(sys!.content, /SOMENTE com um objeto JSON/);
  assert.match(sys!.content, /nunca diga que o conjunto está aprovado/);
  assert.match(sys!.content, /Não cite números/);
  assert.match(user!.content, /### Cálculo 1: .*Viga CA/);
  assert.match(user!.content, /### Cálculo 2: [\s\S]*Marcas: .*✗/);
  assert.doesNotMatch(user!.content, /PASSO A PASSO/);
  assert.match(user!.content, /Total de cálculos: 2$/);
});

test("F6: entradas salvas estranhas são limpas antes de ir para a IA", () => {
  const [it] = cleanItems([{ calcName: { x: 1 }, inputs: [{ label: "<b>a</b>", value: 5, unit: null }, null, "x"], report: 42 }]);
  assert.deepEqual(it, { calcName: "", inputs: [{ label: "<b>a</b>", value: "5", unit: "" }, { label: "", value: "", unit: "" }, { label: "", value: "", unit: "" }], report: "42" });
  assert.equal(cleanItems([{ calcName: "x", inputs: Array(99).fill({}), report: "" }])[0]!.inputs.length, 40);
});

test("F6: leitura tolerante — aproveita o que veio certo e completa o resto", () => {
  const m = parseMemorial('```json\n{"objeto":"  Viga\\n e cabo. ","criterios":42,"extra":"x"}\n```');
  assert.deepEqual(m, { objeto: "Viga e cabo.", criterios: FALLBACK.criterios, consideracoes: FALLBACK.consideracoes });
  assert.equal(parseMemorial(JSON.stringify({ objeto: "x".repeat(5000) })).objeto.length, 700);
  for (const lixo of ["oi", "{}", '{"objeto":"  "}', '{"objeto":["x"]}']) assert.throws(() => parseMemorial(lixo), undefined, lixo);
});

test("F6: memorial com duas chamadas em paralelo (vale a boa) e verificação de números", async () => {
  const { sent, deps } = fake(good());
  assert.deepEqual(await writeMemorial("dono-1", [viga, cabo], deps), GOOD);
  assert.equal(sent.length, 2, "duas chamadas iguais ao mesmo tempo");
  assert.equal(JSON.parse(sent[0]!).max_tokens, 4000);
  assert.ok(!sent.join().includes("dono-1"));
  const umaRuim = fake(["não é json", good()]);
  assert.deepEqual(await writeMemorial("u", [viga], umaRuim.deps), GOOD);
  const inventa = fake(JSON.stringify({ objeto: "Carga de 987,6 kN." }));
  assert.match((await writeMemorial("u", [viga], inventa.deps)).warning ?? "", /987,6/);
});

test("F6: projeto vazio ou grande demais nem chega à IA", async () => {
  const { sent, deps } = fake(good());
  for (const rows of [[], Array(21).fill(viga)]) await assert.rejects(writeMemorial("u", rows, deps), (e) => e instanceof BadRequest && e.status === 400);
  assert.equal(sent.length, 0);
});

/* ── Rota real (handle + Better Auth) sobre Postgres em memória ── */
const SECRET = "t".repeat(40);
const mem = new PGlite();
let server: Server, ia: Server, url: string;
const prompts: string[] = [];
const port = (s: Server) => (s.address() as AddressInfo).port;
const cookie = (token: string) => `better-auth.session_token=${encodeURIComponent(`${token}.${createHmac("sha256", SECRET).update(token).digest("base64")}`)}`;
const ids: Record<string, number> = {};

before(async () => {
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) await mem.exec(readFileSync(new URL(f, dir), "utf8"));
  for (const id of ["dono", "outro"]) {
    await mem.query(`insert into "user"("id","name","email","emailVerified","createdAt","updatedAt") values ($1,'Fulano '||$1,$1||'@x',true,now(),now())`, [id]);
    await mem.query(`insert into "session"("id","token","userId","expiresAt","accessExpiresAt","createdAt","updatedAt") values ($1,$1,$1,now()+interval '5 hours',now()+interval '1 hour',now(),now())`, [id]);
  }
  const project = async (key: string, items: Array<typeof viga>) => {
    const { rows: [p] } = await mem.query<any>(`insert into "project"("userId","name","client","description","shareToken") values ('dono',$1,'Cliente Sigiloso','Obra na Rua Secreta 123',$2) returning "id"`, [`Projeto ${key}`, `tok-${key}-xxxxxxxxxxxxxxxx`]);
    for (const it of items) await mem.query(`insert into "project_item"("projectId","areaKey","calcId","calcName","inputs","report") values ($1,'civil','concreto',$2,$3,$4)`, [p.id, it.calcName, JSON.stringify(it.inputs), it.report]);
    ids[key] = p.id;
  };
  await project("cheio", [viga, cabo]); await project("vazio", []); await project("grande", Array(21).fill(viga));

  ia = createServer(async (req, res) => {
    let body = ""; for await (const c of req) body += c; prompts.push(body);
    res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: good() } }] }));
  }).listen(0, "127.0.0.1");
  await once(ia, "listening");
  Object.assign(process.env, {
    DATABASE_URL: "postgresql://u:p@127.0.0.1:1/x", BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: "http://localhost:5173", GOOGLE_CLIENT_ID: "x", GOOGLE_CLIENT_SECRET: "x",
    AI_ENABLED: "true", AI_BASE_URL: `http://127.0.0.1:${port(ia)}/v1`, AI_API_KEY: "k", AI_USER_MINUTE: "99",
  });
  const query = async (q: any, p?: any[]) => { const r = await mem.query<any>(q.text ?? q, q.values ?? p); return { ...r, rowCount: r.affectedRows ?? r.rows.length, command: "" }; };
  const { getPool } = await import("../src/db.js");
  Object.assign(getPool(), { query, connect: async () => ({ query, release() {} }) });
  const { handle } = await import("../src/app.js");
  server = createServer(handle).listen(0, "127.0.0.1");
  await once(server, "listening");
  url = `http://127.0.0.1:${port(server)}`;
});
after(async () => { for (const s of [server, ia]) { s.closeAllConnections(); s.close(); } await mem.close(); });
const gen = (key: string, who: string | null, origin = url) => fetch(`${url}/api/ai/memorial/${ids[key] ?? key}`, { method: "POST", headers: { "content-type": "application/json", origin, ...(who ? { cookie: cookie(who) } : {}) }, body: "{}" });

test("rota F6: só o dono gera; outro usuário (mesmo com o link) e outro site são barrados", async () => {
  assert.equal((await gen("cheio", null)).status, 401);
  assert.equal((await gen("cheio", "outro")).status, 403);
  assert.equal((await fetch(`${url}/api/shared/tok-cheio-xxxxxxxxxxxxxxxx`, { headers: { cookie: cookie("outro") } })).status, 200, "o link de leitura continua valendo");
  assert.equal((await gen("cheio", "dono", "https://evil.example")).status, 403);
  assert.equal((await gen("999999", "dono")).status, 404);
  for (const k of ["vazio", "grande"]) assert.equal((await gen(k, "dono")).status, 400);
  assert.equal(prompts.length, 0);
});

test("rota F6: o dono recebe o memorial; nome, cliente, descrição e responsável não vão para a IA", async () => {
  const r = await gen("cheio", "dono");
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), GOOD);
  for (const leak of ["Projeto cheio", "Cliente Sigiloso", "Rua Secreta", "Fulano", "dono@x", '"dono"']) assert.ok(!prompts[0]!.includes(leak), `vazou ${leak}`);
  assert.deepEqual((await mem.query<any>(`select "kind", "status" from "ai_usage"`)).rows, [{ kind: "memorial", status: "ok" }], "duas chamadas, um registro só");
});

test("rota F6: o 6º memorial do dia é recusado com prazo", async () => {
  await mem.query(`insert into "ai_usage"("userId","kind","status") select 'dono','memorial','ok' from generate_series(1, 4)`);
  const r = await gen("cheio", "dono");
  assert.equal(r.status, 429);
  assert.match((await r.json()).error, /5 memoriais/);
  assert.ok(Number(r.headers.get("retry-after")) > 0);
});
