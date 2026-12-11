/**
 * Lê grandezas ("7,5 kW", "25 x 60 cm") de um texto em português e converte para a unidade de um campo.
 * Usado pela F3 da spec 014: quem lê e converte número é este código, nunca a IA.
 */

/** Um valor só vira outro dentro do mesmo grupo. `f` leva à unidade de referência do grupo. */
type Unit = { group: string; f: number };
const U: Record<string, Unit> = {};
const add = (group: string, defs: Array<[names: string, f: number]>) => { for (const [names, f] of defs) for (const n of names.split("|")) U[n] = { group, f }; };
const G = 9.80665;
add("comprimento", [["m|metro|metros", 1], ["cm|centimetro|centimetros", 0.01], ["mm|milimetro|milimetros", 0.001], ["km|quilometro|quilometros", 1000], ["in|pol|polegada|polegadas", 0.0254]]);
add("area", [["m2", 1], ["cm2", 1e-4], ["mm2", 1e-6], ["ha|hectare|hectares", 1e4]]);
add("potencia", [["w|watt|watts", 1], ["kw|quilowatt|quilowatts", 1000], ["mw", 1e6], ["cv|cavalo|cavalos", 735.5], ["hp", 745.7]]);
add("potencia aparente", [["va", 1], ["kva", 1000], ["mva", 1e6]]);
add("tensao", [["v|volt|volts", 1], ["kv", 1000]]);
add("corrente", [["a|ampere|amperes", 1], ["ka", 1000]]);
add("forca", [["n|newton|newtons", 1], ["kn", 1000], ["kgf|kg|quilo|quilos", G], ["tf|t|tonelada|toneladas", 1000 * G]]);
add("momento", [["nm", 1], ["knm", 1000], ["kgfm|kgm", G], ["tfm|tm", 1000 * G]]);
add("carga linear", [["n/m", 1], ["kn/m", 1000], ["kgf/m|kg/m", G], ["tf/m|t/m", 1000 * G]]);
add("pressao", [["pa|n/m2", 1], ["kpa|kn/m2", 1000], ["mpa", 1e6], ["kgf/m2|kg/m2", G], ["tf/m2|t/m2", 1000 * G], ["kgf/cm2|kg/cm2", 1e4 * G]]);
add("tempo", [["s|seg|segundo|segundos", 1], ["ms", 0.001], ["min|minuto|minutos", 60], ["h|hora|horas", 3600]]);
add("anos", [["ano|anos", 1]]);
add("meses", [["mes|meses", 1]]);
add("rotacao", [["rpm", 1]]);
add("temperatura", [["°c|ºc|graus", 1]]);
add("porcentagem", [["%", 0.01]]);
add("chuva", [["mm/h", 1]]);
add("velocidade", [["m/min", 1], ["m/s", 60]]);

/** minúsculas, sem acento, expoentes normais e sem o ponto de "N·m" */
const norm = (s: string) => s.toLowerCase().replace(/²/g, "2").replace(/³/g, "3").replace(/\^/g, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/−/g, "-");
const unitKey = (s: string) => norm(s).replace(/[\s·.*]/g, "");

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
// "knm" também aparece como "kn·m", "kn.m" e "kn m"
const spell = (k: string) => esc(k).replace(/^(kgf|kg|tf|kn|n|t)m$/, "$1\\s?[·.*]?\\s?m");
const UNIT = `(?:${Object.keys(U).sort((a, b) => b.length - a.length).map(spell).join("|")})(?![a-z0-9/²³]|[·*][a-z])`;
const NUM = "\\d+(?:[.,]\\d+)*";
const RE = new RegExp(`(?<![\\w.,])((?:${NUM}\\s*[x×]\\s*)*)(-?${NUM})\\s*(${UNIT})?`, "g");

/** Padrão brasileiro: vírgula é decimal; ponto seguido de 3 casas é milhar ("13.800" = 13800, mas "0.125" = 0,125). */
export function parseBR(t: string): number {
  if (t.includes(",")) return Number(t.replace(/\./g, "").replace(",", "."));
  return /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t) ? Number(t.replace(/\./g, "")) : Number(t);
}

export type Quantity = { n: number; unit: string | null };
export function quantities(text: string): Quantity[] {
  const out: Quantity[] = [];
  for (const m of norm(text).matchAll(RE)) {
    const unit = m[3] ? unitKey(m[3]) : null;
    // "25 x 60 cm": a unidade do fim vale para todos
    for (const t of [...(m[1]!.match(new RegExp(NUM, "g")) ?? []), m[2]!]) { const n = parseBR(t); if (Number.isFinite(n)) out.push({ n, unit }); }
  }
  return out;
}

const same = (a: Quantity, b: Quantity) => {
  const ua = a.unit ? U[a.unit]! : null, ub = b.unit ? U[b.unit]! : null;
  return a.n === b.n && (ua && ub ? ua.group === ub.group && ua.f === ub.f : ua === ub);
};

/** Converte para a unidade do campo (`hint`). Sem unidade onde ela faz falta, ou de outro tipo → null: não se adivinha. */
export function convert(q: Quantity, hint: string | undefined): number | null {
  const to = U[unitKey((hint ?? "").replace("A/cabo", "A"))], from = q.unit ? U[q.unit]! : null;
  let v: number;
  if (to) { if (!from || from.group !== to.group) return null; v = (q.n * from.f) / to.f; }
  else if (!from) v = q.n;
  else if (from.group === "porcentagem" && /^(—|0–1)?$/.test(hint ?? "")) v = q.n / 100;
  else return null;
  return Number(v.toPrecision(10));
}

/** O trecho citado é uma única grandeza que existe de fato no texto? */
export function findQuoted(quote: string, text: string): Quantity | null {
  const q = quantities(quote);
  return q.length === 1 && quantities(text).some((t) => same(t, q[0]!)) ? q[0]! : null;
}

export const includesText = (text: string, quote: string) => { const c = (s: string) => norm(s).replace(/\s+/g, " ").trim(); return c(quote).length >= 3 && c(text).includes(c(quote)); };
