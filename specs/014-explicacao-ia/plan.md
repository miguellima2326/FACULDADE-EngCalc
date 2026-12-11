# Plano 014 — IA que explica e orienta

Spec: [spec.md](spec.md) · Constituição: [../constitution.md](../constitution.md)

## Decisões assumidas (a spec deixou 3 perguntas em aberto; sem resposta, valem estes padrões)
| Pergunta | Padrão adotado | Como mudar |
|----------|----------------|------------|
| Cotas | 20/dia e 3/min por usuário, 300/dia global | variáveis `AI_USER_DAILY`, `AI_USER_MINUTE`, `AI_GLOBAL_DAILY` |
| Quem vê F1/F3 | todos os usuários logados, **mas** `AI_ENABLED=false` em produção até a aceitação manual passar | `AI_ENABLED` na Vercel |
| F4 | texto fixo (sem IA), revisado por você | — |

## Visão geral
```
core:     fields[].help (F4)                         ← sem rede, sem IA
backend:  ai.ts  (cliente OmniRoute, cotas, prompts, validação)
          app.ts (POST /api/ai/explain, POST /api/ai/suggest, resumo admin)
          migrations/007_ai_usage.sql
frontend: ai.tsx (ExplainBox, SuggestBox) · worksheet.tsx (botão + "?") · calc-index.tsx (caixa F3)
infra:    vercel.json (maxDuration) · variáveis AI_* na Vercel · OmniRoute na VPS (já pronto)
```
Nada do que já existe muda de comportamento: as rotas novas são aditivas e a IA desligada
deixa o app idêntico ao de hoje (exceto os "?" da F4, que não dependem de IA).

## Ordem de implementação (cada fase fecha com testes verdes)
| Fase | Conteúdo | Por que nessa ordem |
|------|----------|---------------------|
| 0 | Branch `feat/spec-014-ia` a partir de `devel`; `npm test` verde como linha de base; script de teste do backend | base limpa |
| 1 | **F4** — `help` no core, "?" no front, teste | entrega valor sem depender de IA/VPS |
| 2 | **Fundação de IA** — migração 007, `ai.ts` (cliente, cotas, registro), config por env | F1 e F3 usam a mesma base |
| 3 | **F1** — `/api/ai/explain` + botão | valida a ligação ponta a ponta com o OmniRoute |
| 4 | **F3** — `/api/ai/suggest` + caixa no índice | a mais delicada (JSON + whitelist) fica por último |
| 5 | Admin (uso/erros), `vercel.json`, variáveis, preview, aceitação manual | fechamento |

## Detalhes técnicos por parte

### F4 — `help` nos campos (implementada)
- Textos em `packages/core/src/ajuda.ts` (um arquivo só, para facilitar a revisão), anexados em `data.ts`.
- Todos os campos dos 30 cálculos têm ajuda; `packages/core/test/ajuda.test.ts` cobra isso e o limite de 300 caracteres.
- Front: `FieldLabel` em `worksheet.tsx`; o texto abre abaixo da linha do campo e fecha com Esc ou novo toque no "?".

### Fundação de IA (`apps/backend/src/ai.ts`)
- **Config** lida de `process.env` a cada chamada (permite trocar na Vercel sem rebuild).
- **Cliente:** `fetch` nativo (Node 22) para `${AI_BASE_URL}/chat/completions`, `Authorization: Bearer`,
  `AbortSignal.timeout(25_000)`, `model=AI_MODEL`, `max_tokens=3000`, `temperature` baixa.
  Erros são normalizados em `AiError("AI_UNAVAILABLE")` **sem** carregar URL, chave nem corpo do provedor.
- **Injeção de dependências** (`fetch`, `pool`, `now`) para testar sem rede nem banco real.
- **Cotas:** migração `007_ai_usage.sql`:
  ```sql
  create table if not exists "ai_usage" (
    "id" bigint generated always as identity primary key,
    "userId" text references "user"("id") on delete set null,
    "kind" text not null,            -- 'explain' | 'suggest'
    "status" text not null,          -- 'pending' | 'ok' | 'error' | 'quota'
    "ms" integer, "tokens" integer,
    "createdAt" timestamptz not null default now()
  );
  create index if not exists "ai_usage_user_idx" on "ai_usage"("userId","createdAt" desc);
  create index if not exists "ai_usage_created_idx" on "ai_usage"("createdAt" desc);
  ```
  Fluxo: contar (último minuto / 24 h por usuário; 24 h global, ignorando `quota`). A linha `pending` é inserida **antes** de
  contar, para pedidos simultâneos não furarem o limite. Se estourou, vira `quota` e devolve 429 com `retryAfter`;
  senão chama e atualiza para `ok/error`. Falhas (`error`) não gastam a cota diária, só a do minuto.
  Linhas com mais de 90 dias são apagadas no mesmo passo (cota de retenção, como a do histórico em S6).
- **Privacidade:** funções de montagem de prompt recebem **só** `{calcName, inputs, report}` — o tipo
  não aceita usuário/e-mail, então não há como vazar por engano.

### F1 — `/api/ai/explain`
1. `requireUser` → valida `areaKey/calcId/values` → `calculate()` no servidor.
2. Monta prompt (relatório truncado em 12.000 caracteres) e chama o cliente.
3. **Verificação numérica (E4):** extrai números da resposta (aceita `1.234,56` e `0,5`), compara com o
   conjunto de números das entradas + relatório (normalizados): vale se for um arredondamento de um número conhecido. Ignora inteiros de 0 a 20
   (listas, "3 passos"). Se sobrar número fora do conjunto → anexa o aviso E4.
4. Resposta `200 { text, warning? }`. Front mostra texto puro + aviso C9.

### F3 — `/api/ai/suggest`
1. Catálogo compacto gerado de `DATA` uma vez por processo: `area/id | nome — descrição | campos: id(rótulo,unidade)`.
   **Medir o tamanho na tarefa T3.1.** Se passar de ~12 mil tokens, adicionar um pré-filtro por palavras
   (mesma normalização da busca do índice) e enviar só os ~40 cálculos mais prováveis.
2. Pede **somente JSON**: `{"suggestions":[{"areaKey","calcId","why","values":{}}]}`, no máximo 3.
3. Parser tolerante (extrai o primeiro objeto JSON); validação estrita no servidor: whitelist de
   `areaKey/calcId`, chaves de `values` só dos campos do cálculo, número finito, e **valor só se aparece
   literalmente no texto do usuário** (checagem por números do texto, S4). Uma nova tentativa se o JSON falhar.
4. Front: cartões que abrem a folha pelo mesmo caminho de preenchimento já usado por `links`/`preset`
   (confirmar em T4.3 como `main.tsx` repassa `preset`).

### Admin e operação
- `GET /api/admin/usage` (já existe) ganha bloco `ai`: pedidos 7/30 dias, erros, cotas estouradas;
  `admin.tsx` mostra uma linha. Nada de prompt/resposta guardado.
- `vercel.json`: `functions["api/index.ts"].maxDuration = 30`. Rewrites/CSP **não mudam**.
- Variáveis na Vercel (**você** cria; a chave não passa por mim): `AI_ENABLED=false` (primeiro),
  `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL=auto`, cotas opcionais. Preview e Production separados.
- Rollback: `AI_ENABLED=false` (instantâneo, sem deploy). Reverter o PR remove o código;
  a tabela `ai_usage` pode ficar (inofensiva).

## Testes
- `packages/core/test/ajuda.test.ts` (F4).
- `apps/backend/test/ai.test.ts` com **servidor HTTP falso** no lugar do OmniRoute e **Postgres em memória** (PGlite, só desenvolvimento), que roda as migrações reais:
  cobre toda a tabela de casos da spec. O script raiz `npm test` passa a rodar core **e** backend.
- Rota: teste de fumaça de `401` sem sessão e `403` com `Origin` externo, no estilo da spec 012.
- Manual: checklist de aceitação da spec, em preview, com `AI_ENABLED=true` só no preview.

## Riscos e mitigação
| Risco | Mitigação |
|-------|-----------|
| VPS cai / lenta | C4 (falha graciosa), timeout 25 s, flag `AI_ENABLED` |
| Modelo devolve vazio ("pensando") | `max_tokens` 3000 + tratar vazio ou cortado como indisponível |
| IA inventa número | E4 + princípio "IA não calcula" + aviso C9 |
| Catálogo F3 grande/lento | medir (T3.1), pré-filtro por palavras |
| Provedores grátis mudam/limitam | combo `auto` do OmniRoute com fallback; `AI_MODEL` trocável |
| Chave vaza | só em env da Vercel; rotação documentada; nunca em log/bundle (teste de `grep` no `dist`) |
| Custo/abuso | login + cotas + limite de tamanho de entrada |

## Fora deste plano
Streaming, chat livre, revisão de memorial, backup da VPS (ver spec).
