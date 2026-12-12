/** Testes de aceitação — spec 014, F4 (ajuda dos campos). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../src/index.js";
import { AJUDA } from "../src/ajuda.js";

const calcs = Object.values(DATA as Record<string, any>).flatMap((a) => a.calcs as any[]);

test("F4: todo campo tem ajuda de até 300 caracteres", () => {
  for (const c of calcs) for (const f of c.fields) {
    assert.ok(f.help?.trim(), `${c.id}.${f.id} sem ajuda`);
    assert.ok(f.help.length <= 300, `${c.id}.${f.id}: ${f.help.length} caracteres`);
  }
});

test("F4: nenhuma ajuda aponta para cálculo ou campo que não existe", () => {
  for (const [calcId, campos] of Object.entries(AJUDA)) {
    const c = calcs.find((x) => x.id === calcId);
    assert.ok(c, `cálculo ${calcId} não existe`);
    for (const id of Object.keys(campos)) assert.ok(c.fields.some((f: any) => f.id === id), `${calcId}.${id} não existe`);
  }
});
