import React from "react";
import { DATA } from "@engcalc/core";
import { notifyIfExpired } from "./account.js";

/* ═══════════ IA (spec 014): explica o que o motor calculou, nunca calcula ═══════════ */

const DISCLAIMER = "Gerado por IA, pode conter erros. Vale o cálculo; o projeto final exige responsável técnico habilitado.";

/** A IA está ligada no servidor? Uma consulta por visita; em caso de falha, tenta de novo na próxima folha. */
let status: Promise<boolean> | null = null;
export function useAiEnabled() {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    status ??= fetch("/api/ai/status", { credentials: "include" }).then(async (r) => r.ok && (await r.json()).enabled === true).catch(() => false);
    status.then((v) => { if (!v) status = null; if (alive) setOn(v); });
    return () => { alive = false; };
  }, []);
  return on;
}

const OFFLINE = "Não foi possível falar com o servidor.";
/** Chama uma rota de IA. `null` = cancelado. Erros viram uma mensagem pronta para a tela. */
export async function callAI(route: "explain" | "suggest" | "client-text" | `memorial/${number}`, body: unknown, signal: AbortSignal): Promise<{ data: any } | { error: string } | null> {
  try {
    const r = await fetch(`/api/ai/${route}`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
    const b = await r.json().catch(() => null);
    if (signal.aborted) return null;
    notifyIfExpired(b);
    return r.ok && b ? { data: b } : { error: b?.error || OFFLINE };
  } catch { return signal.aborted ? null : { error: OFFLINE }; }
}

type State = { kind: "idle" | "busy" } | { kind: "done"; text: string; warning?: string } | { kind: "error"; message: string };

const CLIENT_NOTE = "Texto gerado com apoio de IA. Revise antes de enviar: quem responde pelo serviço é você.";
type TextKind = "explain" | "client";
const LABEL: Record<TextKind, { idle: string; busy: string; retry: string; title: string; wait: string }> = {
  explain: { idle: "✦ explicar com IA", busy: "explicando…", retry: "tentar explicar de novo", title: "Explicação · IA", wait: "A IA está lendo o relatório. Costuma levar de 5 a 20 segundos." },
  client: { idle: "✦ texto para o cliente", busy: "escrevendo…", retry: "tentar o texto de novo", title: "Texto para o cliente · IA", wait: "A IA está escrevendo a mensagem. Costuma levar de 5 a 20 segundos." },
};
const ROUTE: Record<TextKind, "explain" | "client-text"> = { explain: "explain", client: "client-text" };

/**
 * Texto da IA sobre o resultado na tela: "explicar com IA" (spec 014) ou "texto para o cliente" (spec 015).
 * Devolve o botão (vai na fileira copiar · gerar PDF) e o painel (logo abaixo dela).
 * `values` são as entradas do resultado que está na tela, não o que foi digitado depois.
 */
export function useAiText(kind: TextKind, areaKey: string, calcId: string, values: Record<string, number | string | null> | undefined) {
  const enabled = useAiEnabled();
  const [st, setSt] = React.useState<State>({ kind: "idle" });
  const [draft, setDraft] = React.useState("");
  const [copied, setCopied] = React.useState(false);
  const pending = React.useRef<AbortController | null>(null);
  // resultado novo: descarta o texto antigo e cancela o que estiver a caminho
  React.useEffect(() => { setSt({ kind: "idle" }); setCopied(false); return () => pending.current?.abort(); }, [values]);
  if (!enabled || !values) return { button: null, panel: null };
  const L = LABEL[kind];

  const run = async () => {
    const ctl = new AbortController();
    pending.current = ctl;
    setSt({ kind: "busy" });
    const r = await callAI(ROUTE[kind], { areaKey, calcId, values }, ctl.signal);
    if (!r) return;
    if ("data" in r) { setDraft(r.data.text); setSt({ kind: "done", text: r.data.text, warning: r.data.warning }); }
    else setSt({ kind: "error", message: r.error });
  };
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(true); } catch { /* sem permissão: o texto segue selecionável */ }
  };

  const button = st.kind === "done" ? null
    : <button type="button" className="btn-copy-report btn-ai" onClick={run} disabled={st.kind === "busy"} aria-busy={st.kind === "busy"}>
      {st.kind === "busy" ? L.busy : st.kind === "error" ? L.retry : L.idle}</button>;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const panel = <div aria-live="polite">
    {st.kind === "busy" && <p className="ai-status">{L.wait}</p>}
    {st.kind === "error" && <p className="ai-status ai-warn">{st.message}</p>}
    {st.kind === "done" && <section className="ai-box" aria-label={L.title}>
      <div className="ai-box-head"><span className="ws-block-label">{L.title}</span>
        {kind === "explain" && <button type="button" className={`btn-copy-report${copied ? " copied" : ""}`}
          onClick={() => copy([st.text, st.warning && `⚠ ${st.warning}`, DISCLAIMER].filter(Boolean).join("\n\n"))}>{copied ? "copiado" : "copiar"}</button>}
      </div>
      {kind === "explain"
        ? <div className="ai-text">{st.text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}</div>
        : <>
          <textarea className="ai-draft" value={draft} rows={Math.min(16, Math.max(5, Math.ceil(draft.length / 34) + draft.split("\n").length))} aria-label="Texto para o cliente (pode editar)" onChange={(e) => { setDraft(e.target.value); setCopied(false); }} />
          <div className="ai-send">
            <button type="button" className={`btn-copy-report${copied ? " copied" : ""}`} onClick={() => copy(draft)}>{copied ? "copiado" : "copiar"}</button>
            <a className="btn-copy-report btn-wa" href={`https://wa.me/?text=${encodeURIComponent(draft)}`} target="_blank" rel="noopener noreferrer">enviar pelo WhatsApp</a>
            {canShare && <button type="button" className="btn-copy-report" onClick={() => navigator.share({ text: draft }).catch(() => {})}>compartilhar</button>}
          </div>
        </>}
      {st.warning && <p className="ai-warn">⚠ {st.warning}</p>}
      <p className="ai-note">{kind === "client" ? CLIENT_NOTE : DISCLAIMER}</p>
    </section>}
  </div>;
  return { button, panel };
}

/* ── F3: achar o cálculo certo ── */
/** `tips` e `alert` só vêm na 1ª sugestão; `noMatch` só sem sugestões (spec 016). */
type Suggestion = { areaKey: string; calcId: string; why: string; values: Record<string, string>; tips?: Record<string, string>; alert?: string };
type NoMatch = { why: string; check: string[] };
type Find = { kind: "idle" | "busy" } | { kind: "done"; list: Suggestion[]; noMatch?: NoMatch } | { kind: "error"; message: string };
const MAX_TEXT = 500;

/** Nome curto: "P — potência ativa" vira "P"; "Trifásico (3 condutores)" vira "Trifásico". */
export const shortLabel = (label: string) => { const head = label.split(/ — | \(/)[0]!.trim(); return head.length <= 28 ? head : label; };
/** Os números que já vão preenchidos, curtos, para a pessoa conferir antes de abrir. */
const filled = (calc: any, values: Record<string, string>): string[] => calc.fields.filter((f: any) => !f.options && values[f.id] !== undefined).map((f: any) =>
  `${shortLabel(f.label)} = ${values[f.id]!.replace(".", ",")}${/^(—)?$/.test(f.hint ?? "") ? "" : ` ${f.hint}`}`);

export function SuggestBox({ onOpen }: { onOpen: (areaKey: string, calcId: string, values: Record<string, string>, tips?: Record<string, string>) => void }) {
  const enabled = useAiEnabled();
  const [text, setText] = React.useState("");
  const [st, setSt] = React.useState<Find>({ kind: "idle" });
  const pending = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => pending.current?.abort(), []);
  if (!enabled) return null;
  const ready = text.trim().length >= 5 && st.kind !== "busy";

  const find = async () => {
    if (!ready) return;
    const ctl = new AbortController();
    pending.current = ctl;
    setSt({ kind: "busy" });
    const r = await callAI("suggest", { text: text.trim() }, ctl.signal);
    if (r) setSt("data" in r ? { kind: "done", list: r.data.suggestions ?? [], noMatch: r.data.noMatch } : { kind: "error", message: r.error });
  };

  return <details className="ai-find">
    <summary><span className="ai-find-k">IA</span> Não sabe qual cálculo usar? Descreva o que você precisa</summary>
    <form onSubmit={(e) => { e.preventDefault(); find(); }}>
      <textarea value={text} maxLength={MAX_TEXT} rows={2} aria-label="Descreva o que você precisa" placeholder="Ex.: preciso ligar um chuveiro de 7,5 kW a 20 m do quadro" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); find(); } }} />
      <div className="ai-find-bar">
        <span className="ai-count">{text.length}/{MAX_TEXT}</span>
        <button type="submit" className="btn-link" disabled={!ready}>{st.kind === "busy" ? "Procurando…" : "Achar cálculo"}</button>
      </div>
    </form>
    <div aria-live="polite">
      {st.kind === "busy" && <p className="ai-note">Costuma levar de 5 a 20 segundos.</p>}
      {st.kind === "error" && <p className="ai-warn">{st.message} Você ainda pode usar a busca acima.</p>}
      {st.kind === "done" && !st.list.length && !st.noMatch && <p className="ai-note">Não achei um cálculo para isso. Tente dizer o que você quer descobrir, ou use a busca acima.</p>}
      {st.kind === "done" && !st.list.length && st.noMatch && <section className="ai-nomatch" aria-label="Nenhum cálculo serve">
        <p className="ai-nomatch-head">Nenhum cálculo do EngCalc resolve isso diretamente</p>
        {st.noMatch.why && <p>{st.noMatch.why}</p>}
        {st.noMatch.check.length > 0 && <><p className="ai-nomatch-sub">O que verificar</p><ul>{st.noMatch.check.map((c, i) => <li key={i}>{c}</li>)}</ul></>}
        <p className="ai-note">Orientação feita por IA. Na dúvida, consulte um profissional habilitado.</p>
      </section>}
      {st.kind === "done" && st.list.length > 0 && <>
        {st.list.map((s) => {
          const calc = (DATA as Record<string, any>)[s.areaKey]?.calcs.find((c: any) => c.id === s.calcId);
          if (!calc) return null;
          const ready = filled(calc, s.values);
          const nTips = Object.keys(s.tips ?? {}).length;
          return <React.Fragment key={`${s.areaKey}/${s.calcId}`}>
            <button type="button" className="ai-card" onClick={() => onOpen(s.areaKey, s.calcId, s.values, s.tips)}>
              <span className="ai-card-head"><span className="ai-card-name">{calc.name}</span><span className="ai-card-go" aria-hidden="true">abrir →</span></span>
              {s.why && <span className="ai-card-why">{s.why}</span>}
              {ready.length > 0 && <span className="ai-card-vals">{ready.map((v: string) => <span className="ai-chip" key={v}>{v}</span>)}</span>}
              {nTips > 0 && <span className="ai-card-tips">✦ com dicas de onde achar {nTips > 1 ? `${nTips} dados que faltam` : "1 dado que falta"}</span>}
            </button>
            {s.alert && <p className="ai-alert">⚠ {s.alert}</p>}
          </React.Fragment>;
        })}
        <p className="ai-note">Sugestão feita por IA. Confira se o cálculo serve e se os valores estão certos antes de calcular.</p>
      </>}
    </div>
  </details>;
}
