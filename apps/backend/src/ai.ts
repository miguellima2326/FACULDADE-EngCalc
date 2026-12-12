/**
 * Base da IA (spec 014): configuração, cliente do OmniRoute, cotas e registro de uso.
 *
 * Princípio: os números vêm só do @engcalc/core. A IA explica e encaminha, nunca calcula.
 * O endereço e a chave do OmniRoute não podem sair daqui: nem em log, nem em erro (C7).
 */

export type Message = { role: "system" | "user"; content: string };
export type AiKind = "explain" | "suggest" | "client" | "memorial";
type Env = Record<string, string | undefined>;
/** O pedaço do pg.Pool usado aqui — permite testar com um Postgres em memória. */
export type Db = { query: (sql: string, params?: any[]) => Promise<{ rows: any[] }> };
/**
 * `maxTokens`: respostas longas precisam de mais espaço que o padrão.
 * `parallel`: quantas chamadas iguais disparar juntas; vale a primeira boa (o memorial usa 2, porque o
 * modelo às vezes "pensa" sem parar e esperar uma segunda tentativa não caberia no tempo).
 */
export type Deps = { db: Db; env?: Env; fetch?: typeof fetch; timeoutMs?: number; maxTokens?: number; parallel?: number };

/* ── Erros devolvidos ao usuário ── */
export class AiError extends Error {
  constructor(public status: number, public code: "AI_UNAVAILABLE" | "AI_QUOTA", message: string, public retryAfter?: number) { super(message); }
}
const unavailable = () => new AiError(503, "AI_UNAVAILABLE", "IA indisponível no momento. O cálculo continua valendo.");

/** Motivo interno da falha, seguro para log: nunca contém URL, chave ou resposta do provedor. */
class ProviderError extends Error {}
/** A resposta chegou, mas não serve (outro idioma, fora do formato): vale tentar mais uma vez. */
class BadAnswer extends ProviderError {}

/* ── Configuração: lida a cada chamada ── */
const limit = (raw: string | undefined, fallback: number) => {
  const n = Number(raw);
  return raw?.trim() && Number.isInteger(n) && n >= 0 ? n : fallback;
};
export function aiConfig(env: Env = process.env) {
  const baseUrl = (env.AI_BASE_URL ?? "").trim().replace(/\/+$/, ""), apiKey = (env.AI_API_KEY ?? "").trim();
  return {
    enabled: env.AI_ENABLED === "true" && !!baseUrl && !!apiKey,
    baseUrl, apiKey,
    model: env.AI_MODEL?.trim() || "auto",
    userMinute: limit(env.AI_USER_MINUTE, 3),
    userDaily: limit(env.AI_USER_DAILY, 20),
    globalDaily: limit(env.AI_GLOBAL_DAILY, 300),
    /** o memorial é o pedido mais pesado: tem limite próprio, além do diário geral (spec 015, M8) */
    memorialDaily: limit(env.AI_USER_MEMORIAL_DAILY, 5),
  };
}
type Config = ReturnType<typeof aiConfig>;

/** Resumo para o admin. Só contagens: o texto dos pedidos nunca é guardado. */
export async function aiSummary(db: Db, env: Env = process.env) {
  const { rows: [r] } = await db.query(
    `select count(*) filter (where "createdAt" > now() - interval '1 day' and "status" not in ('quota', 'error'))::int as "d1",
            count(*) filter (where "createdAt" > now() - interval '7 days' and "status" <> 'quota')::int as "d7",
            count(*) filter (where "status" <> 'quota')::int as "d30",
            count(*) filter (where "kind" = 'explain' and "status" <> 'quota')::int as "explain30",
            count(*) filter (where "kind" = 'suggest' and "status" <> 'quota')::int as "suggest30",
            count(*) filter (where "kind" = 'client' and "status" <> 'quota')::int as "client30",
            count(*) filter (where "kind" = 'memorial' and "status" <> 'quota')::int as "memorial30",
            -- 'pending' antigo = a função foi interrompida antes de registrar o fim
            count(*) filter (where "status" = 'error' or ("status" = 'pending' and "createdAt" < now() - interval '2 minutes'))::int as "errors30",
            count(*) filter (where "status" = 'quota')::int as "quota30",
            (avg("ms") filter (where "status" = 'ok'))::int as "avgMs"
       from "ai_usage" where "createdAt" > now() - interval '30 days'`);
  const cfg = aiConfig(env);
  return { ...r, enabled: cfg.enabled, globalDaily: cfg.globalDaily };
}

/* ── Cliente do OmniRoute (API compatível com a da OpenAI) ── */
/** Cabe na função da Vercel (maxDuration 60 s) com folga para o banco e a resposta. */
const TIMEOUT_MS = 50_000;
/**
 * Às vezes o modelo "pensa" sem parar e estoura o limite de tokens (~20 s); o mesmo pedido, repetido,
 * costuma sair em 5–15 s. Só tenta de novo se ainda sobrar tempo para uma tentativa inteira.
 */
const RETRY_MIN_MS = 22_000;
/** Folgado: parte dos modelos gasta tokens "pensando" e devolve texto vazio se o limite for baixo. */
const MAX_TOKENS = 3000;

/** Modelos menores às vezes trocam de idioma no meio da frase. Grego fica de fora: γ, φ e σ são notação. */
const FOREIGN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Arabic}]/u;

async function callModel(cfg: Config, messages: Message[], doFetch: typeof fetch, timeoutMs: number, maxTokens = MAX_TOKENS, cancel?: AbortSignal) {
  let res: Response, data: any;
  try {
    res = await doFetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({ model: cfg.model, messages, max_tokens: maxTokens, temperature: 0.2, stream: false }),
      redirect: "error", // não leva a chave para outro endereço
      signal: cancel ? AbortSignal.any([AbortSignal.timeout(timeoutMs), cancel]) : AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) { await res.body?.cancel(); throw new ProviderError(`http ${res.status}`); }
    data = await res.json();
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    const name = (error as Error)?.name;
    throw new ProviderError(name === "TimeoutError" || name === "AbortError" ? "timeout" : name === "SyntaxError" ? "resposta não é JSON" : "falha de rede");
  }
  const choice = data?.choices?.[0];
  if (choice?.finish_reason === "length") throw new BadAnswer("resposta cortada");
  const raw = choice?.message?.content;
  const text = typeof raw === "string" ? raw.replace(/<think>[\s\S]*?<\/think>/g, "").trim() : "";
  if (!text) throw new ProviderError("resposta vazia");
  if (FOREIGN.test(text)) throw new BadAnswer("resposta em outro alfabeto");
  const tokens = data?.usage?.total_tokens;
  return { text, tokens: Number.isInteger(tokens) ? (tokens as number) : null };
}

/* ── Cotas (C3) ── */
const MINUTE = 60, DAY = 24 * 60 * 60;
const waitText = (s: number) => (s <= 90 ? `${s} segundos` : s < 5400 ? `${Math.ceil(s / 60)} minutos` : `${Math.ceil(s / 3600)} horas`);

/**
 * Registra o pedido e só depois conta, para pedidos simultâneos enxergarem uns aos outros.
 * No limite diário, falhas não contam: servidor fora do ar não gasta a cota do aluno.
 */
async function reserve(db: Db, cfg: Config, userId: string, kind: AiKind): Promise<string> {
  const { rows: [created] } = await db.query(`insert into "ai_usage"("userId", "kind") values ($1, $2) returning "id"`, [userId, kind]);
  const id = String(created.id);
  const left = (seconds: number, where: string) =>
    `ceil(extract(epoch from min("createdAt") filter (where ${where}) + interval '${seconds} seconds' - now()))::int`;
  const minute = `"userId" = $1 and "createdAt" > now() - interval '1 minute'`;
  const mine = `"userId" = $1 and "status" <> 'error'`, all = `"status" <> 'error'`, memorial = `${mine} and "kind" = 'memorial'`;
  const { rows: [c] } = await db.query(
    `select count(*) filter (where ${minute})::int as "minute", ${left(MINUTE, minute)} as "minuteLeft",
            count(*) filter (where ${mine})::int as "daily", ${left(DAY, mine)} as "dailyLeft",
            count(*) filter (where ${all})::int as "global", ${left(DAY, all)} as "globalLeft",
            count(*) filter (where ${memorial})::int as "memorial", ${left(DAY, memorial)} as "memorialLeft"
       from "ai_usage" where "createdAt" > now() - interval '1 day' and "status" <> 'quota' and "id" < $2`, [userId, id]);

  const over = c.global >= cfg.globalDaily ? { wait: c.globalLeft, why: "O limite diário de uso da IA no site foi atingido." }
    : c.daily >= cfg.userDaily ? { wait: c.dailyLeft, why: `Você já usou a IA ${cfg.userDaily} vezes nas últimas 24 horas.` }
    : kind === "memorial" && c.memorial >= cfg.memorialDaily ? { wait: c.memorialLeft, why: `Você já gerou ${cfg.memorialDaily} memoriais nas últimas 24 horas.` }
    : c.minute >= cfg.userMinute ? { wait: c.minuteLeft, why: "Muitos pedidos seguidos para a IA." }
    : null;
  if (over) {
    await db.query(`update "ai_usage" set "status" = 'quota' where "id" = $1`, [id]);
    const wait = Math.max(1, over.wait ?? DAY);
    throw new AiError(429, "AI_QUOTA", `${over.why} Tente de novo em ${waitText(wait)}.`, wait);
  }
  return id;
}

/** Fecha o registro e apaga o que passou de 90 dias. Falhar aqui não pode custar a resposta ao usuário. */
async function finish(db: Db, id: string, status: "ok" | "error", ms: number, tokens: number | null) {
  try {
    await db.query(`update "ai_usage" set "status" = $2, "ms" = $3, "tokens" = $4 where "id" = $1`, [id, status, ms, tokens]);
    await db.query(`delete from "ai_usage" where "createdAt" < now() - interval '90 days'`);
  } catch { console.error("[ia] falha ao registrar o uso"); }
}

/** Única porta de saída para a IA: confere se está ligada, aplica a cota, chama e registra. */
export async function askAI(userId: string, kind: AiKind, messages: Message[], deps: Deps): Promise<string>;
/** Com `parse`, a resposta é lida no formato esperado; se `parse` lançar erro, a IA ganha uma segunda chance. */
export async function askAI<T>(userId: string, kind: AiKind, messages: Message[], deps: Deps, parse: (text: string) => T): Promise<T>;
export async function askAI(userId: string, kind: AiKind, messages: Message[], deps: Deps, parse: (text: string) => unknown = (t) => t): Promise<unknown> {
  const cfg = aiConfig(deps.env);
  if (!cfg.enabled) throw unavailable();
  let id: string;
  try { id = await reserve(deps.db, cfg, userId, kind); } catch (error) {
    if (error instanceof AiError) throw error;
    console.error("[ia] falha ao consultar a cota");
    throw unavailable();
  }
  const start = Date.now(), total = deps.timeoutMs ?? TIMEOUT_MS;
  const left = () => total - (Date.now() - start);
  const one = async (cancel?: AbortSignal) => {
    const { text, tokens } = await callModel(cfg, messages, deps.fetch ?? fetch, left(), deps.maxTokens, cancel);
    let value: unknown;
    try { value = parse(text); } catch { throw new BadAnswer("resposta fora do formato"); }
    return { value, tokens };
  };
  const attempt = async () => {
    const n = Math.max(1, deps.parallel ?? 1);
    if (n === 1) return one();
    const stops = Array.from({ length: n }, () => new AbortController());
    try { return await Promise.any(stops.map((s) => one(s.signal))); }
    catch (error) { const all = (error as AggregateError).errors ?? [error]; throw all.find((e) => e instanceof BadAnswer) ?? all[0]; }
    finally { for (const s of stops) s.abort(); } // a mais lenta não precisa terminar
  };
  try {
    const { value, tokens } = await attempt().catch((error) => {
      if (error instanceof BadAnswer && left() > Math.min(RETRY_MIN_MS, total * 0.45)) return attempt();
      throw error;
    });
    await finish(deps.db, id, "ok", Date.now() - start, tokens);
    return value;
  } catch (error) {
    console.error(`[ia] ${kind}: ${error instanceof ProviderError ? error.message : "erro inesperado"}`);
    await finish(deps.db, id, "error", Date.now() - start, null);
    throw unavailable();
  }
}
