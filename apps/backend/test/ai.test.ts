/** Testes de aceitação — spec 014, fase 2 (base da IA). OmniRoute falso por HTTP e Postgres em memória. */
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { aiConfig, askAI, AiError, type Message } from "../src/ai.js";

const KEY = "chave-secreta-de-teste";
const MSG: Message[] = [{ role: "user", content: "oi" }];
const db = new PGlite();
let server: Server, baseUrl: string, env: Record<string, string>;
let calls: Array<{ auth?: string; url?: string; body: any }> = [];
let reply: (req: IncomingMessage, res: ServerResponse) => void;
let logs: string[] = [];
const realError = console.error;

const send = (status: number, body: unknown) => (_: IncomingMessage, res: ServerResponse) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
};
const answer = (content: string | null, finish_reason = "stop") => send(200, { choices: [{ finish_reason, message: { content } }], usage: { total_tokens: 42 } });
const ask = (user = "u1", extra: Record<string, string> = {}, opts = {}) => askAI(user, "explain", MSG, { db, env: { ...env, ...extra }, ...opts });
const usage = async () => (await db.query<any>(`select "userId", "kind", "status", "ms", "tokens" from "ai_usage" order by "id"`)).rows;
const seed = (user: string, n: number, ago: string, status = "ok") =>
  db.query(`insert into "ai_usage"("userId", "kind", "status", "createdAt") select $1, 'explain', $2, now() - $3::interval from generate_series(1, ${n})`, [user, status, ago]);
const rejects = async (p: Promise<unknown>, status: number, code: string) => {
  let caught: any;
  await assert.rejects(p, (e) => { caught = e; return true; });
  assert.ok(caught instanceof AiError, String(caught));
  assert.equal(caught.status, status); assert.equal(caught.code, code);
  const visible = JSON.stringify([caught.message, caught.stack, caught.cause, logs]);
  assert.ok(!visible.includes(KEY) && !visible.includes(baseUrl) && !visible.includes("segredo"), "vazou endereço, chave ou resposta do provedor");
  return caught as AiError;
};

before(async () => {
  console.error = (...a: unknown[]) => { logs.push(a.map(String).join(" ")); };
  const dir = new URL("../migrations/", import.meta.url);
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));
  for (const id of ["u1", "u2"]) await db.query(`insert into "user"("id", "name", "email", "emailVerified", "createdAt", "updatedAt") values ($1, $1, $1 || '@x', true, now(), now())`, [id]);
  server = createServer(async (req, res) => {
    let raw = ""; for await (const c of req) raw += c;
    calls.push({ auth: req.headers.authorization, url: req.url, body: JSON.parse(raw) });
    reply(req, res);
  }).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  env = { AI_ENABLED: "true", AI_BASE_URL: `${baseUrl}/`, AI_API_KEY: KEY };
});
after(async () => { console.error = realError; server.closeAllConnections(); server.close(); await db.close(); });
beforeEach(async () => { calls = []; logs = []; reply = answer("Explicação."); await db.query(`delete from "ai_usage"`); });

test("IA: resposta normal, com registro de uso", async () => {
  assert.equal(await ask(), "Explicação.");
  assert.equal(calls[0]!.url, "/v1/chat/completions");
  assert.equal(calls[0]!.auth, `Bearer ${KEY}`);
  assert.equal(calls[0]!.body.model, "auto");
  assert.ok(calls[0]!.body.max_tokens >= 800);
  const [u] = await usage();
  assert.deepEqual([u.userId, u.kind, u.status, u.tokens], ["u1", "explain", "ok", 42]);
  assert.ok(u.ms >= 0);
});

test("IA: o raciocínio do modelo não aparece na resposta", async () => {
  reply = answer("<think>hmm, 99 kN</think>\nTexto final: γc, φ12,5 e σ ✓.");
  assert.equal(await ask(), "Texto final: γc, φ12,5 e σ ✓.");
});

test("IA: desligada ou sem configuração → indisponível, sem chamada externa", async () => {
  for (const off of [{ AI_ENABLED: "false" }, { AI_ENABLED: "" }, { AI_API_KEY: "" }, { AI_BASE_URL: "" }]) await rejects(ask("u1", off), 503, "AI_UNAVAILABLE");
  assert.equal(calls.length, 0);
  assert.equal((await usage()).length, 0);
});

test("IA: falhas do provedor viram 'indisponível' sem vazar nada", async () => {
  const ruins = [
    send(401, { error: `segredo: ${KEY} inválida` }), send(500, "segredo"), send(200, "<html>segredo"), send(200, {}),
    answer(""), answer(null), answer("<think>só pensou</think>"),
    (_: IncomingMessage, res: ServerResponse) => { res.writeHead(302, { location: `${baseUrl}/outro` }); res.end(); },
    (req: IncomingMessage) => { req.socket.destroy(); },
  ];
  for (const r of ruins) { reply = r; await rejects(ask("u1", { AI_USER_MINUTE: "99" }), 503, "AI_UNAVAILABLE"); }
  assert.equal(calls.length, ruins.length, "não deve seguir redirecionamento nem repetir");
  assert.ok((await usage()).every((u) => u.status === "error"));
});

test("IA: resposta cortada, em outro alfabeto ou fora do formato ganha uma segunda chance, numa cota só", async () => {
  const bad = answer("resiste ao 反复支持 do eixo"), good = answer("Texto bom.");
  reply = (q, r) => (calls.length === 1 ? bad : good)(q, r);
  assert.equal(await ask(), "Texto bom.");
  reply = bad; calls = [];
  await rejects(ask(), 503, "AI_UNAVAILABLE");
  assert.equal(calls.length, 2);
  reply = answer("não é json"); calls = [];
  await rejects(askAI("u1", "suggest", MSG, { db, env }, JSON.parse), 503, "AI_UNAVAILABLE");
  assert.equal(calls.length, 2);
  const cut = answer("pela meta", "length");
  reply = (q, r) => (calls.length === 1 ? cut : good)(q, r); calls = [];
  assert.equal(await ask("u2"), "Texto bom.");
  assert.equal(calls.length, 2);
  assert.deepEqual((await usage()).map((u) => u.status), ["ok", "error", "error", "ok"]);
});

test("IA: em paralelo, vale a primeira resposta boa e a outra é cancelada; duas ruins → nova rodada", async () => {
  const slow = (q: IncomingMessage, r: ServerResponse) => { const t = setTimeout(() => answer("lenta")(q, r), 2000); r.on("close", () => clearTimeout(t)); };
  reply = (q, r) => (calls.length === 1 ? slow : answer("rápida"))(q, r);
  const t0 = Date.now();
  assert.equal(await ask("u1", {}, { parallel: 2 }), "rápida");
  assert.ok(Date.now() - t0 < 1500, "não espera a lenta");
  assert.equal(calls.length, 2);
  reply = (q, r) => (calls.length <= 2 ? answer("pela meta", "length") : answer("boa"))(q, r); calls = [];
  assert.equal(await ask("u2", {}, { parallel: 2 }), "boa");
  assert.ok(calls.length >= 3, "duas rodadas (a última chamada pode ser cancelada antes de chegar)");
  await new Promise((r) => setTimeout(r, 100)); // deixa a chamada cancelada terminar antes do próximo teste
  assert.deepEqual((await usage()).map((u) => u.status), ["ok", "ok"], "um registro por pedido");
});

test("IA: sem tempo para outra tentativa inteira, não repete", async () => {
  reply = (q, r) => setTimeout(() => answer("pela meta", "length")(q, r), 300);
  await rejects(ask("u1", {}, { timeoutMs: 500 }), 503, "AI_UNAVAILABLE");
  assert.equal(calls.length, 1);
});

test("IA: demora além do limite → indisponível", async () => {
  reply = () => {};
  await rejects(ask("u1", {}, { timeoutMs: 50 }), 503, "AI_UNAVAILABLE");
  assert.match(logs.join(), /timeout/);
});

test("IA: banco fora do ar → indisponível, sem chamar a IA", async () => {
  await rejects(ask("u1", {}, { db: { query: async () => { throw new Error("segredo"); } } }), 503, "AI_UNAVAILABLE");
  assert.equal(calls.length, 0);
});

test("cota: 4º pedido no mesmo minuto é recusado; outro usuário segue", async () => {
  for (let i = 0; i < 3; i++) await ask();
  const e = await rejects(ask(), 429, "AI_QUOTA");
  assert.ok(e.retryAfter! > 0 && e.retryAfter! <= 60, `retryAfter=${e.retryAfter}`);
  assert.equal(calls.length, 3);
  assert.equal(await ask("u2"), "Explicação.");
});

test("cota: pedidos simultâneos não furam o limite", async () => {
  const r = await Promise.allSettled(Array.from({ length: 8 }, () => ask()));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 3);
  assert.equal(calls.length, 3);
});

test("cota: 21º pedido do dia é recusado e libera quando o mais antigo sai das 24 h", async () => {
  await seed("u1", 1, "23 hours"); await seed("u1", 18, "2 hours");
  await ask();
  const e = await rejects(ask(), 429, "AI_QUOTA");
  assert.ok(Math.abs(e.retryAfter! - 3600) < 30, `retryAfter=${e.retryAfter}`);
  assert.match(e.message, /60 minutos/);
});

test("cota: falhas, recusas e pedidos de ontem não gastam a cota diária", async () => {
  await seed("u1", 50, "2 hours", "error"); await seed("u1", 50, "2 hours", "quota"); await seed("u1", 50, "25 hours");
  assert.equal(await ask(), "Explicação.");
});

test("cota: limite global vale para todos", async () => {
  await seed("u2", 5, "2 hours");
  await rejects(ask("u1", { AI_GLOBAL_DAILY: "5" }), 429, "AI_QUOTA");
  assert.equal(calls.length, 0);
});

test("cota: registros com mais de 90 dias são apagados", async () => {
  await seed("u2", 3, "91 days");
  await ask();
  assert.equal((await usage()).length, 1);
});

test("cota: no máximo 5 memoriais por dia; os outros usos seguem livres", async () => {
  await db.query(`insert into "ai_usage"("userId", "kind", "status", "createdAt") select 'u1', 'memorial', 'ok', now() - interval '3 hours' from generate_series(1, 5)`);
  const e = await rejects(askAI("u1", "memorial", MSG, { db, env }), 429, "AI_QUOTA");
  assert.match(e.message, /5 memoriais/);
  assert.ok(Math.abs(e.retryAfter! - 21 * 3600) < 60, `retryAfter=${e.retryAfter}`);
  assert.equal(await askAI("u1", "client", MSG, { db, env }), "Explicação.");
  assert.equal(await askAI("u1", "memorial", MSG, { db, env: { ...env, AI_USER_MEMORIAL_DAILY: "6" } }), "Explicação.");
  assert.deepEqual((await usage()).slice(-3).map((u) => `${u.kind}:${u.status}`), ["memorial:quota", "client:ok", "memorial:ok"]);
});

test("configuração: limites inválidos caem no padrão", () => {
  const c = aiConfig({ AI_USER_DAILY: "abc", AI_USER_MINUTE: "-1", AI_GLOBAL_DAILY: " " });
  assert.deepEqual([c.userDaily, c.userMinute, c.globalDaily, c.memorialDaily, c.model, c.enabled], [20, 3, 300, 5, "auto", false]);
  assert.equal(aiConfig({ AI_USER_DAILY: "0" }).userDaily, 0);
});
