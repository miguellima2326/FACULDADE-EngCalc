import React from "react";
import { DATA } from "@engcalc/core";
import { SuggestBox } from "./ai.js";

const pad2 = (n: number) => String(n + 1).padStart(2, "0");

/* ═══════════ Índice de cálculos: busca em todas as áreas, favoritos e recentes ═══════════ */
const FAV_KEY = "engcalc_favs";
const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function loadFavs(): string[] { try { const v = JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } }
const ALL_CALCS = Object.entries(DATA as Record<string, any>).flatMap(([a, ar]) => ar.calcs.map((c: any, i: number) => ({ a, areaLabel: ar.label as string, c, i, key: `${a}/${c.id}` })));

export function CalcIndex({ area, areaKey, calcId, history, onOpen }: { area: any; areaKey: string; calcId: string | null; history: Array<{ areaKey: string; calcId: string }>; onOpen: (area: string, id: string, values?: Record<string, string>, tips?: Record<string, string>) => void }) {
  const [q, setQ] = React.useState("");
  const [tab, setTab] = React.useState<"area" | "favs" | "recent">("area");
  // trocar de área no topo volta para a lista da área; abrir um favorito/recente de outra área não
  const keepTab = React.useRef(false);
  React.useEffect(() => { if (keepTab.current) keepTab.current = false; else setTab("area"); }, [areaKey]);
  const open = (a: string, id: string) => { if (a !== areaKey && tab !== "area") keepTab.current = true; onOpen(a, id); };
  const [favs, setFavs] = React.useState<string[]>(loadFavs);
  const toggleFav = (key: string) => setFavs((f) => { const next = f.includes(key) ? f.filter((x) => x !== key) : [...f, key]; localStorage.setItem(FAV_KEY, JSON.stringify(next)); return next; });
  const byKey = (k: string) => ALL_CALCS.find((x) => x.key === k);
  const recentes = [...new Set(history.map((h) => `${h.areaKey}/${h.calcId}`))].map(byKey).filter(Boolean).slice(0, 10) as typeof ALL_CALCS;
  const favoritos = favs.map(byKey).filter(Boolean) as typeof ALL_CALCS;
  const query = norm(q.trim());
  const words = query.split(/\s+/).filter(Boolean);
  const results = query ? ALL_CALCS.filter((x) => { const hay = norm(`${x.c.name} ${x.c.desc} ${x.c.norma ?? ""} ${x.areaLabel} ${x.c.formula ?? ""}`); return words.every((w) => hay.includes(w)); }) : null;
  const list = results ?? (tab === "favs" ? favoritos : tab === "recent" ? recentes : ALL_CALCS.filter((x) => x.a === areaKey));
  const mixed = !!results || tab !== "area"; // lista com várias áreas: mostra a área no lugar do número
  return <section className="sheet" id="index-sheet">
    <div className="sheet-head"><span className="sheet-code">{results ? "BUS" : tab === "favs" ? "FAV" : tab === "recent" ? "REC" : area.label.slice(0, 3).toUpperCase()}</span><span className="sheet-title">{results ? "Busca" : tab === "favs" ? "Favoritos" : tab === "recent" ? "Recentes" : area.label}</span><span className="sheet-count">{results ? `${results.length} resultado(s) em todas as áreas` : tab === "area" ? `${area.calcs.length} cálculos · selecione um item` : `${list.length} cálculo(s) de todas as áreas`}</span></div>
    <div className="idx-search"><input type="search" placeholder="Buscar cálculo em todas as áreas (ex.: viga, cabo, curto, polia)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar cálculo" /></div>
    <SuggestBox onOpen={onOpen} />
    {!results && <div className="idx-tabs" role="tablist" aria-label="O que mostrar">
      {([["area", area.label, area.calcs.length], ["favs", "★ Favoritos", favoritos.length], ["recent", "Recentes", recentes.length]] as const).map(([k, label, n]) =>
        <button key={k} role="tab" aria-selected={tab === k} className={`idx-tab${tab === k ? " active" : ""}`} onClick={() => setTab(k)}>{label}<span className="idx-tab-n">{n}</span></button>)}
    </div>}
    {list.map((x) => { const fav = favs.includes(x.key); return <div className="calc-row" key={x.key}>
      <button className={`calc-item ${x.c.id === calcId && x.a === areaKey ? "active" : ""}`} onClick={() => open(x.a, x.c.id)}>
        <span className="calc-num">{mixed ? x.areaLabel.slice(0, 3).toUpperCase() : pad2(x.i)}</span>
        <span className="calc-info"><span className="calc-name">{x.c.name}</span><span className="calc-desc">{x.c.desc}</span></span>
        {x.c.norma ? <span className="norma-stamp">{x.c.norma}</span> : <span className="calc-index-arrow">→</span>}
      </button>
      <button className={`fav-btn${fav ? " on" : ""}`} onClick={() => toggleFav(x.key)} aria-pressed={fav} aria-label={fav ? `Tirar ${x.c.name} dos favoritos` : `Favoritar ${x.c.name}`} title={fav ? "Tirar dos favoritos" : "Favoritar"}>{fav ? "★" : "☆"}</button>
    </div>; })}
    {results?.length === 0 && <div className="hist-empty">Nenhum cálculo encontrado para "{q}".</div>}
    {!results && tab === "favs" && !favoritos.length && <div className="hist-empty">Nenhum favorito ainda.<br />Toque na ☆ ao lado de um cálculo para guardá-lo aqui.</div>}
    {!results && tab === "recent" && !recentes.length && <div className="hist-empty">Nenhum cálculo feito ainda.<br />Os que você calcular aparecem aqui.</div>}
  </section>;
}

