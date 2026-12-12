import React from "react";
import { callAI, useAiEnabled } from "./ai.js";
import type { Project } from "./projects.js";

/* ═══════════ Spec 015 · F6 — memorial descritivo (rascunho) ═══════════
 * A IA escreve só os itens 1, 2 e 5. Cabeçalho, resumo de cada cálculo, tabelas, verificações,
 * pendências e assinatura saem daqui, dos cálculos salvos: nenhum número passa pela IA. */

type Texts = { objeto: string; criterios: string; consideracoes: string; warning?: string };
type State = { kind: "idle" | "busy" } | { kind: "done"; texts: Texts } | { kind: "error"; message: string };

const MAX_ITEMS = 20;
const NOTE = "Rascunho gerado com apoio de IA a partir dos cálculos do EngCalc. Os números e as verificações vêm do motor de cálculo; os textos dos itens 1, 2 e 5 foram escritos por IA. Revise tudo antes de usar: quem assina responde pelo documento.";

/** Parte de resultados do relatório salvo (sem o passo a passo) e as linhas de verificação dela. */
const results = (report: string) => report.split("── PASSO A PASSO")[0]!.replace(/\s+$/, "");
const checks = (report: string) => results(report).split("\n").map((l) => l.trim()).filter((l) => /[✓✗⚠]/u.test(l));
const verdict = (lines: string[]) =>
  lines.some((l) => l.includes("✗")) ? { mark: "✗", text: "Não atende: precisa ser revisto antes da execução." }
  : lines.some((l) => l.includes("⚠")) ? { mark: "⚠", text: "Atende às verificações feitas, com pontos a confirmar." }
  : lines.length ? { mark: "✓", text: "Atende às verificações feitas." }
  : { mark: "·", text: "Resultado sem verificação automática: conferir manualmente." };

export function useMemorial(p: Project | null) {
  const enabled = useAiEnabled();
  const [st, setSt] = React.useState<State>({ kind: "idle" });
  const pending = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => pending.current?.abort(), []);
  if (!enabled || !p || p.readOnly || !p.items.length) return { button: null, panel: null };
  const tooMany = p.items.length > MAX_ITEMS;

  const run = async () => {
    pending.current?.abort();
    const ctl = new AbortController(); pending.current = ctl;
    setSt({ kind: "busy" });
    const r = await callAI(`memorial/${p.id}`, {}, ctl.signal);
    if (!r) return;
    setSt("data" in r ? { kind: "done", texts: r.data } : { kind: "error", message: r.error });
  };

  const button = st.kind === "done" ? null
    : <button type="button" className="ws-tool btn-ai" onClick={run} disabled={st.kind === "busy" || tooMany} aria-busy={st.kind === "busy"}
        title={tooMany ? `O memorial aceita até ${MAX_ITEMS} cálculos` : "Rascunho de memorial descritivo com os cálculos deste projeto"}>
      {st.kind === "busy" ? "escrevendo memorial…" : st.kind === "error" ? "tentar o memorial de novo" : "✦ memorial descritivo"}</button>;
  const panel = <div aria-live="polite">
    {st.kind === "busy" && <p className="ai-status memo-status">A IA está escrevendo o memorial. Costuma levar de 10 a 30 segundos.</p>}
    {st.kind === "error" && <p className="ai-status ai-warn memo-status">{st.message}</p>}
    {st.kind === "done" && <MemorialDoc p={p} texts={st.texts} onClose={() => setSt({ kind: "idle" })} />}
  </div>;
  return { button, panel };
}

function MemorialDoc({ p, texts, onClose }: { p: Project; texts: Texts; onClose: () => void }) {
  const doc = React.useRef<HTMLDivElement>(null);
  const [copied, setCopied] = React.useState(false);
  const items = p.items.map((it) => { const lines = checks(it.report); return { it, lines, v: verdict(lines) }; });
  const pend = items.flatMap(({ it, lines }, i) => lines.filter((l) => /[✗⚠]/u.test(l)).map((l) => ({ n: i + 1, name: it.calcName, line: l })));
  const failed = items.some(({ v }) => v.mark === "✗");
  const today = new Date().toLocaleDateString("pt-BR");

  /** Para o Word: HTML (mantém títulos e tabelas) e texto puro de reserva. Leva o que a pessoa editou. */
  const copy = async () => {
    const el = doc.current; if (!el) return;
    const html = `<meta charset="utf-8">${el.innerHTML}`;
    try {
      if (typeof ClipboardItem === "function") await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([el.innerText], { type: "text/plain" }) })]);
      else await navigator.clipboard.writeText(el.innerText);
      setCopied(true); setTimeout(() => setCopied(false), 1500);
    } catch { /* sem permissão: o texto segue selecionável */ }
  };
  /** Imprime só o memorial (o PDF do projeto continua no outro botão). */
  const print = () => {
    document.body.classList.add("print-memo");
    const off = () => { document.body.classList.remove("print-memo"); window.removeEventListener("afterprint", off); };
    window.addEventListener("afterprint", off);
    window.print();
  };

  return <section className="memo" aria-label="Memorial descritivo (rascunho)">
    <div className="memo-bar">
      <span className="ws-block-label memo-label">Memorial descritivo · rascunho com IA · clique no texto para editar</span>
      <button type="button" className={`ws-tool${copied ? " copied" : ""}`} onClick={copy}>{copied ? "copiado ✓" : "copiar para o Word"}</button>
      <button type="button" className="ws-tool" onClick={print}>gerar PDF do memorial</button>
      <button type="button" className="ws-tool" onClick={onClose}>fechar</button>
    </div>
    {texts.warning && <p className="ai-warn memo-warn">⚠ {texts.warning}</p>}
    <div className="memo-doc" ref={doc} contentEditable suppressContentEditableWarning spellCheck lang="pt-BR">
      <h1>Memorial descritivo e de cálculo — {p.name}</h1>
      <table className="memo-head"><tbody>
        <tr><th>Cliente / obra</th><td>{p.client || "—"}</td></tr>
        <tr><th>Responsável técnico</th><td>{p.ownerName}</td></tr>
        <tr><th>Data</th><td>{today}</td></tr>
      </tbody></table>
      {failed && <p className="memo-alert"><b>⚠ Há itens que não atendem às verificações.</b> Veja o item 4, Pendências, antes de usar este documento.</p>}

      <h2>1. Objeto</h2>
      <p>{texts.objeto}</p>
      <h2>2. Critérios, normas e premissas</h2>
      <p>{texts.criterios}</p>

      <h2>3. Cálculos</h2>
      {items.map(({ it, v }, i) => <div className="memo-calc" key={it.id}>
        <h3>3.{i + 1} {it.calcName}</h3>
        <p><b>Resumo:</b> {v.mark} {v.text}</p>
        {it.inputs.length > 0 && <table className="memo-table"><caption>Dados de entrada</caption><tbody>
          {it.inputs.map((x, k) => <tr key={k}><td>{x.label}</td><td className="memo-num">{x.value} {x.unit}</td></tr>)}
        </tbody></table>}
        <p className="memo-cap">Resultados e verificações</p>
        <pre className="memo-report">{results(it.report)}</pre>
      </div>)}

      <h2>4. Pendências</h2>
      {pend.length
        ? <ul className="memo-checks">{pend.map((x, k) => <li key={k}><b>3.{x.n} {x.name}:</b> {x.line}</li>)}</ul>
        : <p>Nenhuma verificação com ✗ ou ⚠ nos cálculos deste memorial.</p>}

      <h2>5. Considerações finais</h2>
      <p>{texts.consideracoes}</p>

      <table className="memo-sign"><tbody>
        <tr><th>Nome</th><td></td><th>Registro (CREA/CFT)</th><td></td></tr>
        <tr><th>ART / RRT nº</th><td></td><th>Assinatura</th><td></td></tr>
      </tbody></table>
      <p className="memo-note">{NOTE}</p>
    </div>
  </section>;
}
