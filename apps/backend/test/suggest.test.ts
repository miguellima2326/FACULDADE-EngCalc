/** Testes de aceitação — spec 014, F3 (achar o cálculo certo). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DATA } from "@engcalc/core";
import { BadRequest } from "../src/explain.js";
import { convert, findQuoted, parseBR, quantities } from "../src/quantities.js";
import { parseSuggestions, suggestCalcs, suggestMessages } from "../src/suggest.js";

const one = (id: string, values: unknown, text: string) => parseSuggestions(JSON.stringify({ suggestions: [{ id, why: "porque sim", values }] }), text)[0]?.values;
const v = (field: string, quote: string, option?: string) => ({ field, quote, option });

test("grandezas: lê números e unidades como se escreve no Brasil", () => {
  const q = (t: string) => quantities(t).map((x) => `${x.n} ${x.unit}`);
  assert.deepEqual(q("chuveiro de 7,5kW a 20 metros, 220V"), ["7.5 kw", "20 metros", "220 v"]);
  assert.deepEqual(q("viga 25 x 60 cm, vão de 6 m"), ["25 cm", "60 cm", "6 m"]);
  assert.deepEqual(q("13.800 V, 1.234,5 kg/m² e 0.125 m"), ["13800 v", "1234.5 kg/m2", "0.125 m"]);
  assert.deepEqual(q("momento de 50 kN·m, 30 kN.m e 12 kN/m"), ["50 knm", "30 knm", "12 kn/m"]);
  assert.deepEqual(q("de 80 °C até -20 °C; 92%"), ["80 °c", "-20 °c", "92 %"]);
  assert.deepEqual(q("3 pilares e 100 kg/m³"), ["3 null", "100 null"]);
  assert.deepEqual(["7.5", "1.500", "1.500,25", "0.125", "12.5"].map(parseBR), [7.5, 1500, 1500.25, 0.125, 12.5]);
});

test("grandezas: converte só entre unidades do mesmo tipo e nunca adivinha", () => {
  const c = (t: string, hint: string) => convert(quantities(t)[0]!, hint);
  assert.equal(c("7500 W", "kW"), 7.5);
  assert.equal(c("0,25 m", "cm"), 25);
  assert.equal(c("2 kgf/cm²", "kPa"), 196.133);
  assert.equal(c("80 tf", "kN"), 784.532);
  assert.equal(c("92%", "—"), 0.92);
  assert.equal(c("4%", "%"), 4);
  assert.equal(c("10 anos", "anos"), 10);
  assert.equal(c("300 A", "A/cabo"), 300);
  assert.equal(c("7500", "kW"), null, "sem unidade não vale");
  assert.equal(c("20 m", "kW"), null);
  assert.equal(c("20 m", "—"), null);
});

test("grandezas: toda unidade de campo é conhecida ou é contagem/coeficiente", () => {
  const semConversao = new Set(["—", "", "0–1", "entradas", "/°C", "dentes", "un", "m/m", "circuitos", "cabos", "K·m/W", "V/A·km", "A·√s/mm²", "kg/m³", "kg/kg cim.", "×", "cv/kW", "kN·m²"]);
  for (const a of Object.values(DATA as Record<string, any>)) for (const c of a.calcs) for (const f of c.fields) {
    if (f.type === "select" || semConversao.has(f.hint ?? "")) continue;
    assert.equal(convert(quantities(`5 ${f.hint.replace("A/cabo", "A")}`)[0]!, f.hint), 5, `${c.id}.${f.id}: ${f.hint}`);
    for (const u of f.units ?? []) assert.ok(Math.abs(convert(quantities(`1 ${u.value}`)[0]!, f.hint)! - u.factor) < 1e-9, `${c.id}.${f.id}: ${u.value}`);
  }
});

test("F3: 'chuveiro 7,5 kW a 20 m' abre o cabo com potência e comprimento", () => {
  const t = "preciso ligar um chuveiro de 7,5 kW a 20 metros do quadro";
  assert.deepEqual(one("eletrica/secao_cabo", [v("P", "7,5 kW"), v("L", "20 m")], t), { modo: "potencia", P: "7.5", L: "20" });
  // o mesmo chuveiro em watts não vira 7500 kW
  assert.equal(one("eletrica/secao_cabo", [v("P", "7500 W")], "chuveiro de 7.500 W")!.P, "7.5");
});

test("F3: só entra valor que está no texto", () => {
  const t = "circuito de 7,5 kW";
  for (const bad of ["220 V", "5 kW", "7,5", "7,5 m", "75 kW", "kW", "", "7,5 kW e 7,5 kW"]) assert.equal(findQuoted(bad, t), null, bad);
  assert.deepEqual(one("eletrica/secao_cabo", [v("V", "220 V"), v("Ib", "7,5 kW"), v("inventado", "7,5 kW"), v("__proto__", "7,5 kW"), { field: "P", quote: 7.5 }, null, "x"], t), {});
  assert.equal(findQuoted("20 °C", "câmara a -20 °C"), null, "sinal não se perde");
});

test("F3: medidas juntas (25x60 cm) preenchem um campo cada", () => {
  const t = "viga de 25x60 cm com vão de 6 m";
  assert.deepEqual(one("civil/concreto", [v("bw", "25 cm"), v("h", "60 cm"), v("L", "6 m")], t), { bw: "25", h: "60", L: "6" });
  assert.deepEqual(one("civil/concreto", [v("bw", "25x60 cm")], t), {}, "trecho com dois números é ambíguo");
});

test("F3: opções precisam existir e estar no texto", () => {
  const t = "circuito trifásico de alumínio, 85 A";
  assert.deepEqual(one("eletrica/secao_cabo", [v("sistema", "Trifásico", "tri"), v("material", "cobre", "cu"), v("isolacao", "alumínio", "banana"), v("Ib", "85 A")], t), { sistema: "tri", modo: "corrente", Ib: "85" });
  // opção escolhida no texto manda: campo que ela esconde não entra
  assert.deepEqual(one("eletrica/secao_cabo", [v("modo", "potência", "potencia"), v("Ib", "85 A")], "pela potência, 85 A"), { modo: "potencia" });
});

test("F3: motor usa a unidade da placa", () => {
  assert.deepEqual(one("eletrica/motor", [v("P", "10 cv"), v("V", "380 V")], "motor de 10 cv em 380 V"), { unidade: "cv", P: "10", V: "380" });
  assert.deepEqual(one("eletrica/motor", [v("P", "5500 W")], "motor de 5500 W"), { unidade: "kw", P: "5.5" });
});

test("F3: cálculo que não existe é descartado; repetidos e excesso também", () => {
  const s = (id: string) => ({ id, why: "x" });
  const r = parseSuggestions("```json\n" + JSON.stringify({ suggestions: [s("eletrica/nada"), s("civil/motor"), s("__proto__/x"), s("constructor/x"), s("eletrica/motor/x"), {}, null, s("eletrica/motor"), s("eletrica/motor"), s("eletrica/icc"), s("civil/laje"), s("civil/idf")] }) + "\n```", "texto");
  assert.deepEqual(r.map((x) => x.calcId), ["motor", "icc", "laje"]);
  assert.deepEqual(parseSuggestions('{"suggestions":[]}', "x"), []);
  for (const lixo of ["oi", "{}", '{"suggestions":1}', "[]"]) assert.throws(() => parseSuggestions(lixo, "x"), undefined, lixo);
});

test("F3: todo valor sugerido é aceito pela folha (campos e opções existem)", () => {
  for (const [a, ar] of Object.entries(DATA as Record<string, any>)) for (const c of ar.calcs) assert.ok(suggestMessages("x")[0]!.content.includes(`${a}/${c.id} | `), c.id);
  for (const o of ["cv", "kw"]) assert.ok((DATA as any).eletrica.calcs.find((c: any) => c.id === "motor").fields.find((f: any) => f.id === "unidade").options.some((x: any) => x.value === o), `unidade ${o}`);
});

test("F3: texto vazio, longo ou de outro tipo não chega à IA; pedido não leva id do usuário", async () => {
  const sent: string[] = [];
  const deps = {
    db: { query: async () => ({ rows: [{ id: 1, minute: 0, daily: 0, global: 0 }] }) }, env: { AI_ENABLED: "true", AI_BASE_URL: "http://x/v1", AI_API_KEY: "k" },
    fetch: (async (_: unknown, i: any) => { sent.push(i.body); return Response.json({ choices: [{ finish_reason: "stop", message: { content: '{"suggestions":[]}' } }] }); }) as typeof fetch,
  };
  for (const p of [null, {}, { text: 1 }, { text: "   " }, { text: "a".repeat(501) }]) await assert.rejects(suggestCalcs("aluno-77", p, deps), (e) => e instanceof BadRequest && e.status === 400);
  assert.equal(sent.length, 0);
  assert.deepEqual(await suggestCalcs("aluno-77", { text: "a".repeat(500), email: "a@b.c" }, deps), { suggestions: [] });
  assert.ok(!sent[0]!.includes("aluno-77") && !sent[0]!.includes("a@b.c"));
});
