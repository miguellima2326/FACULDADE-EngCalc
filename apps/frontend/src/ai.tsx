import React from "react";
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

type State = { kind: "idle" | "busy" } | { kind: "done"; text: string; warning?: string } | { kind: "error"; message: string };

/** `values` são as entradas do resultado que está na tela, não o que foi digitado depois. */
export function ExplainBox({ areaKey, calcId, values }: { areaKey: string; calcId: string; values: Record<string, number | string | null> }) {
  const enabled = useAiEnabled();
  const [st, setSt] = React.useState<State>({ kind: "idle" });
  const [copied, setCopied] = React.useState(false);
  const pending = React.useRef<AbortController | null>(null);
  // resultado novo: descarta a explicação antiga e cancela a que estiver a caminho
  React.useEffect(() => { setSt({ kind: "idle" }); setCopied(false); return () => pending.current?.abort(); }, [values]);
  if (!enabled) return null;

  const explain = async () => {
    const ctl = new AbortController();
    pending.current = ctl;
    setSt({ kind: "busy" });
    try {
      const r = await fetch("/api/ai/explain", { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ areaKey, calcId, values }), signal: ctl.signal });
      const b = await r.json().catch(() => null);
      notifyIfExpired(b);
      if (ctl.signal.aborted) return;
      setSt(r.ok && b?.text ? { kind: "done", text: b.text, warning: b.warning } : { kind: "error", message: b?.error || "IA indisponível no momento. O cálculo continua valendo." });
    } catch {
      if (!ctl.signal.aborted) setSt({ kind: "error", message: "Não foi possível falar com o servidor. O cálculo continua valendo." });
    }
  };
  const copy = async (d: { text: string; warning?: string }) => {
    try { await navigator.clipboard.writeText([d.text, d.warning && `⚠ ${d.warning}`, DISCLAIMER].filter(Boolean).join("\n\n")); setCopied(true); } catch { /* sem permissão: o texto segue selecionável */ }
  };

  return <div className="ai-box">
    {st.kind !== "done" && <button type="button" className="btn-link" onClick={explain} disabled={st.kind === "busy"}>{st.kind === "busy" ? "Lendo o relatório…" : st.kind === "error" ? "Tentar de novo" : "Explicar com IA"}</button>}
    <div aria-live="polite">
      {st.kind === "busy" && <p className="ai-note">Costuma levar de 5 a 15 segundos.</p>}
      {st.kind === "error" && <p className="ai-warn">{st.message}</p>}
      {st.kind === "done" && <>
        <div className="ws-block-label" style={{ padding: 0 }}>Explicação</div>
        <p className="ai-text">{st.text}</p>
        {st.warning && <p className="ai-warn">⚠ {st.warning}</p>}
        <p className="ai-note">{DISCLAIMER}</p>
      </>}
    </div>
    {st.kind === "done" && <button type="button" className={`btn-copy-report${copied ? " copied" : ""}`} onClick={() => copy(st)}>{copied ? "copiado" : "copiar explicação"}</button>}
  </div>;
}
