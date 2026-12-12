import React from "react";
import { DATA } from "@engcalc/core";
import { notifyIfExpired } from "./account.js";

/* ═══════════ IA (spec 014): explica o que o motor calculou, nunca calcula ═══════════ */

const DISCLAIMER = "Gerado por IA, pode conter erros. Vale o cálculo; o projeto final exige responsável técnico habilitado.";

/** A IA está ligada no servidor? Uma consulta por visita; em caso de falha, tenta de novo na próxima folha. */
let status: Promise<boolean> | null = null;
function useAiEnabled() {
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
async function callAI(route: "explain" | "suggest", body: unknown, signal: AbortSignal): Promise<{ data: any } | { error: string } | null> {
  try {
    const r = await fetch(`/api/ai/${route}`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
    const b = await r.json().catch(() => null);
    if (signal.aborted) return null;
    notifyIfExpired(b);
    return r.ok && b ? { data: b } : { error: b?.error || OFFLINE };
  } catch { return signal.aborted ? null : { error: OFFLINE }; }
}

type State = { kind: "idle" | "busy" } | { kind: "done"; text: string; warning?: string } | { kind: "error"; message: string };

/**
 * "Explicar com IA": devolve o botão (vai na fileira copiar · gerar PDF) e o painel (logo abaixo dela).
 * `values` são as entradas do resultado que está na tela, não o que foi digitado depois.
 */
export function useExplain(areaKey: string, calcId: string, values: Record<string, number | string | null> | undefined) {
  const enabled = useAiEnabled();
  const [st, setSt] = React.useState<State>({ kind: "idle" });
  const [copied, setCopied] = React.useState(false);
  const pending = React.useRef<AbortController | null>(null);
  // resultado novo: descarta a explicação antiga e cancela a que estiver a caminho
  React.useEffect(() => { setSt({ kind: "idle" }); setCopied(false); return () => pending.current?.abort(); }, [values]);
  if (!enabled || !values) return { button: null, panel: null };

  const explain = async () => {
    const ctl = new AbortController();
    pending.current = ctl;
    setSt({ kind: "busy" });
    const r = await callAI("explain", { areaKey, calcId, values }, ctl.signal);
    if (r) setSt("data" in r ? { kind: "done", text: r.data.text, warning: r.data.warning } : { kind: "error", message: r.error });
  };
  const copy = async (d: { text: string; warning?: string }) => {
    try { await navigator.clipboard.writeText([d.text, d.warning && `⚠ ${d.warning}`, DISCLAIMER].filter(Boolean).join("\n\n")); setCopied(true); } catch { /* sem permissão: o texto segue selecionável */ }
  };

  const button = st.kind === "done" ? null
    : <button type="button" className="btn-copy-report btn-ai" onClick={explain} disabled={st.kind === "busy"} aria-busy={st.kind === "busy"}>
      {st.kind === "busy" ? "explicando…" : st.kind === "error" ? "tentar explicar de novo" : "✦ explicar com IA"}</button>;
  const panel = <div aria-live="polite">
    {st.kind === "busy" && <p className="ai-status">A IA está lendo o relatório. Costuma levar de 5 a 15 segundos.</p>}
    {st.kind === "error" && <p className="ai-status ai-warn">{st.message}</p>}
    {st.kind === "done" && <section className="ai-box" aria-label="Explicação feita por IA">
      <div className="ai-box-head"><span className="ws-block-label">Explicação · IA</span>
        <button type="button" className={`btn-copy-report${copied ? " copied" : ""}`} onClick={() => copy(st)}>{copied ? "copiado" : "copiar"}</button></div>
      <div className="ai-text">{st.text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}</div>
      {st.warning && <p className="ai-warn">⚠ {st.warning}</p>}
      <p className="ai-note">{DISCLAIMER}</p>
    </section>}
  </div>;
  return { button, panel };
}

/* ── F3: achar o cálculo certo ── */
type Suggestion = { areaKey: string; calcId: string; why: string; values: Record<string, string> };
type Find = { kind: "idle" | "busy" } | { kind: "done"; list: Suggestion[] } | { kind: "error"; message: string };
const MAX_TEXT = 500;

/** Nome curto: "P — potência ativa" vira "P"; "Trifásico (3 condutores)" vira "Trifásico". */
export const shortLabel = (label: string) => { const head = label.split(/ — | \(/)[0]!.trim(); return head.length <= 28 ? head : label; };
/** Os números que já vão preenchidos, curtos, para a pessoa conferir antes de abrir. */
const filled = (calc: any, values: Record<string, string>): string[] => calc.fields.filter((f: any) => !f.options && values[f.id] !== undefined).map((f: any) =>
  `${shortLabel(f.label)} = ${values[f.id]!.replace(".", ",")}${/^(—)?$/.test(f.hint ?? "") ? "" : ` ${f.hint}`}`);

export function SuggestBox({ onOpen }: { onOpen: (areaKey: string, calcId: string, values: Record<string, string>) => void }) {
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
    if (r) setSt("data" in r ? { kind: "done", list: r.data.suggestions ?? [] } : { kind: "error", message: r.error });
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
      {st.kind === "busy" && <p className="ai-note">Costuma levar de 5 a 15 segundos.</p>}
      {st.kind === "error" && <p className="ai-warn">{st.message} Você ainda pode usar a busca acima.</p>}
      {st.kind === "done" && !st.list.length && <p className="ai-note">Não achei um cálculo para isso. Tente dizer o que você quer descobrir, ou use a busca acima.</p>}
      {st.kind === "done" && st.list.length > 0 && <>
        {st.list.map((s) => {
          const calc = (DATA as Record<string, any>)[s.areaKey]?.calcs.find((c: any) => c.id === s.calcId);
          if (!calc) return null;
          const ready = filled(calc, s.values);
          return <button type="button" className="ai-card" key={`${s.areaKey}/${s.calcId}`} onClick={() => onOpen(s.areaKey, s.calcId, s.values)}>
            <span className="ai-card-head"><span className="ai-card-name">{calc.name}</span><span className="ai-card-go" aria-hidden="true">abrir →</span></span>
            {s.why && <span className="ai-card-why">{s.why}</span>}
            {ready.length > 0 && <span className="ai-card-vals">{ready.map((v: string) => <span className="ai-chip" key={v}>{v}</span>)}</span>}
          </button>;
        })}
        <p className="ai-note">Sugestão feita por IA. Confira se o cálculo serve e se os valores estão certos antes de calcular.</p>
      </>}
    </div>
  </details>;
}
