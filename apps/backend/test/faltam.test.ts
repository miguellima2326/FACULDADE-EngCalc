/** Testes de aceitação — spec 016 (o que falta e como conseguir), parte do servidor. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { findCalculation } from "@engcalc/core";
import { parseAnswer, suggestCalcs, suggestMessages } from "../src/suggest.js";

const T = "preciso ligar um chuveiro de 7,5 kW a 20 metros do quadro";
const CABO = { id: "eletrica/secao_cabo", why: "acha a bitola", values: [{ field: "P", quote: "7,5 kW" }, { field: "L", quote: "20 metros" }] };
const ask = (o: object, text = T) => parseAnswer(JSON.stringify(o), text);
const help = (calc: string, field: string) => findCalculation("eletrica", calc).fields.find((f: any) => f.id === field).help as string;

test("O2: dicas só para campos que faltam; inexistente, preenchido, select e repetido são ignorados", () => {
  const r = ask({ suggestions: [{ ...CABO, missing: [
    { field: "V", tip: "Veja na etiqueta do disjuntor ou no medidor." },
    { field: "V", tip: "repetida" },
    { field: "L", tip: "já veio no pedido" },
    { field: "inventado", tip: "x" },
    { field: "metodo", tip: "é select" },
    { field: "Ib", tip: "escondido: o pedido escolheu potência" },
    { field: "temp", tip: "  Pergunte\n se o cabo passa no forro.  " },
  ] }] });
  assert.deepEqual(r.suggestions[0]!.tips, { V: "Veja na etiqueta do disjuntor ou no medidor.", temp: "Pergunte se o cabo passa no forro." });
});

test("O2/O6: número da ajuda do campo ou do pedido passa; número inventado derruba só a dica", () => {
  assert.match(help("secao_cabo", "V"), /220/);
  const r = ask({ suggestions: [{ ...CABO, missing: [
    { field: "V", tip: "Em casa costuma ser 127 ou 220 V; confira no quadro." },
    { field: "temp", tip: "Use 35 mm² se o forro for quente." },
    { field: "fp", tip: "O chuveiro de 7,5 kW é resistivo: veja a placa." },
  ] }] });
  assert.deepEqual(Object.keys(r.suggestions[0]!.tips!), ["V", "fp"].filter((k) => help("secao_cabo", k) !== undefined));
  assert.ok(!("temp" in r.suggestions[0]!.tips!));
});

test("O2: até 5 dicas, cortadas no limite; dicas e alerta da 2ª sugestão são ignorados", () => {
  const all = findCalculation("eletrica", "secao_cabo").fields.map((f: any) => ({ field: f.id, tip: `Pergunte ao cliente ${"onde fica ".repeat(40)}` }));
  const r = ask({ suggestions: [{ ...CABO, missing: all }, { id: "eletrica/disjuntor", why: "proteção", values: [], missing: [{ field: "In", tip: "x" }], alert: "Cuidado." }] });
  const tips = Object.values(r.suggestions[0]!.tips!);
  assert.ok(tips.length <= 5 && tips.length > 0);
  assert.ok(tips.every((t) => t.length <= 200));
  assert.equal(r.suggestions[1]!.tips, undefined);
  assert.equal(r.suggestions[1]!.alert, undefined);
});

test("O3: alerta sem número inventado passa; com número inventado cai; 1ª sugestão descartada não passa dicas adiante", () => {
  assert.equal(ask({ suggestions: [{ ...CABO, alert: "Não ligue o chuveiro na tomada: ele precisa de circuito próprio." }] }).suggestions[0]!.alert,
    "Não ligue o chuveiro na tomada: ele precisa de circuito próprio.");
  assert.equal(ask({ suggestions: [{ ...CABO, alert: "Use disjuntor de 63 A." }] }).suggestions[0]!.alert, undefined);
  const r = ask({ suggestions: [{ id: "eletrica/nao_existe", why: "x", values: [], alert: "Cuidado." }, { ...CABO }] });
  assert.equal(r.suggestions.length, 1);
  assert.equal(r.suggestions[0]!.alert, undefined);
});

test("O4: noMatch só com a lista vazia; sem contas; itens limpos e no máximo 4", () => {
  const pc = "quero ligar um pc de 750w na tomada de casa";
  const nm = { why: "O site não tem cálculo de tomada para um aparelho.", check: ["Veja a potência na etiqueta da fonte.", "Dá 6 A em 127 V.", "Veja a corrente da tomada (750 W no pedido).", "Confira o disjuntor do circuito.", "Peça a um eletricista.", "sobra"] };
  const r = ask({ suggestions: [], noMatch: nm }, pc);
  assert.equal(r.noMatch!.why, nm.why);
  assert.deepEqual(r.noMatch!.check, ["Veja a potência na etiqueta da fonte.", "Veja a corrente da tomada (750 W no pedido).", "Confira o disjuntor do circuito.", "Peça a um eletricista."]);
  assert.equal(ask({ suggestions: [CABO], noMatch: nm }).noMatch, undefined, "com sugestão, noMatch é ignorado");
  assert.deepEqual(ask({ suggestions: [], noMatch: { why: "", check: [1, null] } }, pc), { suggestions: [] });
});

test("O9: formato antigo continua valendo; sugestões inválidas sem noMatch dão lista vazia", () => {
  assert.deepEqual(ask({ suggestions: [CABO] }).suggestions[0], { areaKey: "eletrica", calcId: "secao_cabo", why: "acha a bitola", values: { modo: "potencia", P: "7.5", L: "20" } });
  assert.deepEqual(ask({ suggestions: [{ id: "x/y" }] }), { suggestions: [] });
  assert.throws(() => parseAnswer("oi", T));
});

test("O5/O8: prompt fala de profissionais e pede dicas sem números; F3 faz duas chamadas iguais", async () => {
  const sys = suggestMessages(T)[0]!.content;
  assert.match(sys, /profissionais/);
  assert.doesNotMatch(sys, /estudantes/);
  assert.match(sys, /Não escreva números/);
  assert.match(sys, /noMatch/);
  assert.match(sys, /tomada que já existe/);
  const sent: string[] = [];
  const deps = {
    db: { query: async () => ({ rows: [{ id: 1, minute: 0, daily: 0, global: 0 }] }) }, env: { AI_ENABLED: "true", AI_BASE_URL: "http://x/v1", AI_API_KEY: "k" },
    fetch: (async (_: unknown, i: any) => { sent.push(i.body); return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ suggestions: [{ ...CABO, missing: [{ field: "V", tip: "Veja no quadro." }] }] }) } }] }); }) as typeof fetch,
  };
  const r = await suggestCalcs("dono-9", { text: T }, deps);
  assert.deepEqual(r.suggestions[0]!.tips, { V: "Veja no quadro." });
  assert.equal(sent.length, 2);
  assert.ok(!sent.join().includes("dono-9"));
});
