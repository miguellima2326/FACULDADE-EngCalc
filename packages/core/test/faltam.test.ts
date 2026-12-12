/** Testes de aceitação — spec 016, O1 (quadro "Faltam N dados"). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DATA, findCalculation, missingFields } from "../src/index.js";

const ids = (c: any, v: Record<string, string>) => missingFields(c, v).map((f: any) => f.id);

test("O1: lista os obrigatórios vazios e some quando tudo é preenchido", () => {
  const c = findCalculation("eletrica", "secao_cabo");
  const all = ids(c, {});
  assert.ok(all.length >= 3, all.join());
  assert.ok(!c.fields.some((f: any) => f.type === "select" && all.includes(f.id)), "select não entra");
  const first = all[0]!;
  assert.deepEqual(ids(c, { [first]: "7,5" }), all.slice(1));
  assert.deepEqual(ids(c, { [first]: "   " }), all, "só espaço conta como vazio");
  assert.deepEqual(ids(c, Object.fromEntries(all.map((id) => [id, "1"]))), []);
});

test("O1: campo opcional e campo escondido por dependsOn ficam de fora", () => {
  const calcs = Object.values(DATA as Record<string, any>).flatMap((a) => a.calcs as any[]);
  const opt = calcs.find((c) => c.fields.some((f: any) => f.optional))!;
  for (const f of opt.fields.filter((f: any) => f.optional)) assert.ok(!ids(opt, {}).includes(f.id), `${opt.id}.${f.id}`);

  const dep = calcs.find((c) => c.fields.some((f: any) => f.dependsOn && f.type !== "select" && !f.optional))!;
  const f = dep.fields.find((x: any) => x.dependsOn && x.type !== "select" && !x.optional);
  const ctrl = dep.fields.find((x: any) => x.id === f.dependsOn.id);
  const on = ctrl.options.find((o: any) => f.dependsOn.in.includes(o.value)).value;
  const off = ctrl.options.find((o: any) => !f.dependsOn.in.includes(o.value))?.value;
  assert.ok(ids(dep, { [ctrl.id]: on }).includes(f.id), `${dep.id}.${f.id} visível`);
  if (off) assert.ok(!ids(dep, { [ctrl.id]: off }).includes(f.id), `${dep.id}.${f.id} escondido`);
});

test("O1: todo campo que pode faltar tem texto de ajuda para mostrar", () => {
  for (const a of Object.values(DATA as Record<string, any>)) for (const c of a.calcs)
    for (const f of missingFields(c, {})) assert.ok(f.help?.trim(), `${c.id}.${f.id}`);
});
