# Tasks 014

Legenda: `[ ]` a fazer · `[x]` feito · 👤 depende de você (decisão, revisão ou segredo).
Cada task fecha com `npm test` verde e `npm run build` sem erro.

## Fase 0 — Preparação
- [x] T0.1 Criar a branch `feat/spec-014-ia` a partir de `devel`
- [x] T0.2 Rodar `npm test` e `npm run build` e anotar a linha de base — 97 testes passando, build ok (2026-12-11)
- [x] T0.3 Criar a pasta `apps/backend/test/` e fazer o `npm test` da raiz rodar core **e** backend

## Fase 1 — F4: ajuda nos campos (sem IA)
- [x] T1.1 Contrato: textos em `core/src/ajuda.ts`, anexados aos campos em `data.ts`; documentado em `constitution.md` §7
- [x] T1.2 Componente `FieldLabel` em `worksheet.tsx` (botão "?", `aria-expanded`, Esc fecha); o texto abre abaixo da linha, em vez de balão, para funcionar no celular
- [x] T1.3 Estilo do "?" e do balão em `styles.css` (tema claro/escuro, foco visível, toque no celular)
- [x] T1.4 Teste `core/test/ajuda.test.ts`: **todo** campo (não só os difíceis) tem ajuda ≤ 300 caracteres
- [x] T1.5 Escrever `help` — **Elétrica** (Icc, Iz, K, FP, queda de tensão, método de instalação, agrupamento, temperatura, tensão, η/cos φ…)
- [x] T1.6 Escrever `help` — **Civil** (fck, fyk, cobrimento, d/d', TR, tc, C, intensidade, vão, carga…)
- [x] T1.7 Escrever `help` — **Mecânica** (torque, fator de serviço, módulo, grau do parafuso…)
- [ ] T1.8 👤 Revisar os textos de `packages/core/src/ajuda.ts` com o professor/norma (valores usuais e itens de norma citados)

## Fase 2 — Fundação de IA
- [x] T2.1 Migração `007_ai_usage.sql` (tabela + índices), testada em Postgres em memória
- [x] T2.1b Migração aplicada no Neon (produção) em 2026-12-11, autorizada pelo usuário
- [x] T2.2 `backend/src/ai.ts`: leitura de config (`AI_*`), `AiError`, cliente `fetch` com timeout de 25 s e `max_tokens` 3000 (medido: explicações gastam de 1.700 a 3.500 tokens no total)
- [x] T2.3 Cotas: contagem usuário/min, usuário/dia, global/dia; `429` com `retryAfter`; registro `pending→ok/error/quota`; limpeza > 90 dias
- [x] T2.4 Montagem de prompt tipada (`{calcName, inputs, report}`), sem campo de usuário/e-mail
- [x] T2.5 Testes (servidor HTTP falso + Postgres em memória, PGlite): resposta normal, vazia, timeout, 401 do OmniRoute sem vazar URL/chave, cotas (21º/dia, 4º/min, global), `AI_ENABLED=false`

## Fase 3 — F1: explicar resultado
- [x] T3.0 Rodar 5 cálculos reais (viga, cabo, pilar, sapata, eixo) no OmniRoute: 5/5 responderam, em 5 a 12 s
- [x] T3.0b Prompt ajustado (no máximo 5 números, só as marcas presentes) e modelos comparados: `mmcode/MiniMax-M3` escolhido
- [x] T3.1 `POST /api/ai/explain` em `app.ts` (`requireUser`, S2/S3/S4, recálculo no servidor, ignora resultado do navegador)
- [x] T3.2 Prompt de sistema em `explain.ts` + truncamento 12.000 caracteres
- [x] T3.3 Verificação numérica E4 (números pt-BR, aceita arredondamento, ignora inteiros 0–20) + testes (número inventado vs. número do relatório)
- [x] T3.4 Front `ai.tsx`: `ExplainBox` (carregando, erro, texto puro, aviso C9, copiar) e botão em `worksheet.tsx` só com resultado válido e IA ligada (`GET /api/ai/status`)
- [x] T3.5 Testes de rota: `401` sem login, `403` com `Origin` externo, `400` sem `values`, `404` cálculo inexistente

## Fase 4 — F3: achar o cálculo certo
- [x] T4.1 Gerar o catálogo compacto a partir de `DATA` e **medir tokens** (~5 mil: sem pré-filtro)
- [x] T4.2 `POST /api/ai/suggest`: prompt "só JSON", parser tolerante, 1 nova tentativa, validação/whitelist (cálculo, campos, número finito, valor presente no texto)
- [x] T4.3 Confirmar como `main.tsx` repassa `preset` e reutilizar para abrir a folha preenchida
- [x] T4.4 Front: `SuggestBox` em `calc-index.tsx` (caixa, ≤ 500 caracteres, cartões "Abrir … — por quê", estado "não achei")
- [x] T4.5 Testes: calcId inexistente descartado, `values` filtrado, JSON lixo → 1 retry → 503, caso "chuveiro 7,5 kW a 20 m"

## Fase 5 — Fechamento
- [x] T5.1 Admin: bloco `ai` em `/api/admin/stats` (7/30 dias, erros, cotas) e linha em `admin.tsx`
- [x] T5.2 `vercel.json`: `maxDuration` 30 em `api/index.ts` (CSP e rewrites intactos)
- [ ] T5.3 `grep` no `apps/frontend/dist` e no histórico da branch: sem chave nem endereço (ok em 2026-12-11). Falta: `npm audit` aponta 3 pacotes antigos de desenvolvimento (vite, cross-spawn, source-map-js); corrigir em commit separado
- [ ] T5.4 👤 Aceitação **local**: `AI_*` no `.env.local`, entrar em `localhost:5173` e seguir o checklist da spec. O preview da Vercel não serve: o login do Google só aceita o endereço de produção e o localhost
- [ ] T5.5 👤 Criar na Vercel (Production): `AI_ENABLED=false`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL=mmcode/MiniMax-M3`; depois PR e merge (o código entra desligado)
- [ ] T5.6 👤 Mudar `AI_ENABLED=true` em Production, refazer o deploy e repetir o checklist no site
- [ ] T5.7 Atualizar `specs/README.md` (status 014 → ✔ implementada) e apagar a cópia local da chave (`rm ~/.omniroute-key`)

## Itens do lado da VPS (já feitos / manutenção)
- [x] OmniRoute no ar em `127.0.0.1:20128`, HTTPS por Caddy (só `/v1/*`), firewall 22/80/443, SSH só por chave
- [ ] 👤 Guardar fora do servidor as chaves dos provedores de IA (a VPS não tem backup)
- [ ] 👤 Cancelar/renovar a VPS conforme o uso (mensal, sem fidelidade; reembolso só nos 7 primeiros dias)
