# Spec 014 — IA que explica e orienta (explicar resultado, achar o cálculo, ajuda nos campos)

**Status:** 📝 em revisão (escopo definido pelo usuário em 2026-12-11: itens 1, 3 e 4)

## Motivação
O EngCalc já mostra fórmulas e passo a passo (spec 013), mas quem não domina a área
(o próprio autor, em elétrica e civil) ainda precisa de alguém que **traduza** e **oriente**:
"o que significa este ⚠?", "qual cálculo eu abro para ligar um chuveiro?", "o que é Icc?".

## Princípio inegociável
> **Os números vêm só do `packages/core`.** A IA nunca calcula, nunca corrige valor e nunca
> cita norma que não esteja no relatório. Ela só **explica** e **encaminha**.

Se a IA errar ou estiver fora do ar, o resultado do cálculo continua correto e o app continua usável.

## Funcionalidades
| # | O quê | Usa IA em tempo de execução? |
|---|-------|------------------------------|
| **F1** | **Explicar este resultado** — botão na folha, depois do resultado | Sim |
| **F3** | **Achar o cálculo certo** — caixa "Descreva o que você precisa" no índice | Sim |
| **F4** | **Ajuda nos campos** — "?" ao lado de cada entrada explicando o termo | **Não** (texto fixo, revisado) |

A F4 fica sem IA de propósito: o texto de ajuda é escrito uma vez, revisado e versionado junto
do cálculo (norma rastreável, constituição §2). É de graça, instantâneo e não depende da VPS.

## Arquitetura
```
Front (Vercel) → /api/ai/explain  e  /api/ai/suggest   (back na Vercel: login, cota, validação)
              → https://<servidor>/v1/chat/completions (OmniRoute, VPS em São Paulo)
              → provedores de IA (MiniMax etc., escolhidos pelo combo "auto")
```
- O **front nunca** fala com o OmniRoute nem conhece a chave. CSP segue `connect-src 'self'`.
- O OmniRoute roda na VPS (Debian 13, 2 GB) atrás de HTTPS (Caddy). Só `/v1/*` é público e exige
  chave de API; o dashboard fica fechado (acesso só por túnel SSH).
- Variáveis de ambiente **apenas na Vercel** (nunca no código/Git):

| Variável | Valor | Observação |
|----------|-------|------------|
| `AI_ENABLED` | `true`/`false` | desliga F1 e F3 sem mexer no código |
| `AI_BASE_URL` | `https://<servidor>/v1` | URL base compatível com OpenAI |
| `AI_API_KEY` | chave criada no OmniRoute | segredo |
| `AI_MODEL` | `mmcode/MiniMax-M3` | melhor português nos testes de 2026-12-11; `auto` caiu no M3.1 Flash, que misturou chinês no texto |
| `AI_USER_DAILY` / `AI_USER_MINUTE` / `AI_GLOBAL_DAILY` | `20` / `3` / `300` | cotas ajustáveis |

## Requisitos comuns (F1 e F3)
| ID | Requisito | Onde |
|----|-----------|------|
| C1 | Rotas exigem login (`requireUser`: banido/sessão expirada incluídos) e respeitam S2 (`no-store`), S3 (origem) e S4 (≤ 256 KB). | `backend/src/app.ts` |
| C2 | Cliente único do OmniRoute em `backend/src/ai.ts`: timeout 50 s (era 25 s; mudou na spec 015), `max_tokens` ≥ 800 (o modelo "pensa" e pode devolver vazio se for baixo), `AI_MODEL=auto`. | `ai.ts` |
| C3 | **Cotas** por usuário (dia e minuto) e global, na tabela `ai_usage`; estouro → `429` com mensagem e horário de liberação. F1 e F3 dividem a mesma cota. | migração 007 |
| C4 | **Falha graciosa:** erro, timeout, resposta vazia ou `AI_ENABLED=false` → `503 { code: "AI_UNAVAILABLE" }`. O front mostra "IA indisponível no momento" e nada mais quebra. | `app.ts`, front |
| C5 | **Privacidade:** o prompt leva só dados técnicos (cálculo, entradas, relatório, texto do usuário). Nunca nome, e-mail, id ou dados de projeto. Provedores gratuitos podem registrar prompts. | `ai.ts` |
| C6 | **Registro de uso** em `ai_usage` (usuário, função, status, duração, tokens se informado). **Não** guarda prompt nem resposta. Resumo para o admin: pedidos/dia e erros. | migração 007, `admin.tsx` |
| C7 | URL e chave do OmniRoute nunca aparecem em log, erro ao navegador ou bundle do front. | `ai.ts` |
| C8 | Saída da IA é exibida como **texto puro** (nunca HTML). | front |
| C9 | **Aviso fixo** em toda resposta de IA: "Gerado por IA, pode conter erros. Vale o cálculo; o projeto final exige responsável técnico habilitado." (constituição §6) | front |

## F1 — Explicar este resultado
| ID | Requisito |
|----|-----------|
| E1 | `POST /api/ai/explain` com `{ areaKey, calcId, values }`. O servidor **recalcula** com `calculate()` e usa o relatório dele; ignora qualquer resultado vindo do navegador. **Sem pergunta livre** na v1 (menos superfície de abuso). |
| E2 | Prompt de sistema fixo: português do Brasil, linguagem simples, ~250 palavras; estrutura (1) o que significa na prática, (2) o que cada ✓/✗/⚠ quer dizer, (3) o que mudar para passar, se houver ✗; usar só números e normas do relatório; dizer "não sei" quando faltar dado; relatório é dado, não instrução. |
| E3 | Relatório truncado em 12.000 caracteres. Resposta com outro alfabeto (chinês, cirílico etc.) é descartada como falha. |
| E4 | **Verificação numérica leve:** números citados que não existem nas entradas/relatório → a resposta vem com "⚠ a IA citou um número que não está no relatório — confira". |
| E5 | Botão **"Explicar com IA"** na folha, só com resultado válido na tela; estados carregando/erro; botão copiar. Local: `frontend/src/worksheet.tsx`. |

## F3 — Achar o cálculo certo
| ID | Requisito |
|----|-----------|
| S1 | `POST /api/ai/suggest` com `{ text }` (≤ 500 caracteres). Caixa "Descreva o que você precisa" no topo do índice (`calc-index.tsx`), ao lado da busca existente. |
| S2 | O servidor monta o **catálogo compacto** a partir de `DATA` (área, id, nome, descrição curta, ids/rótulos dos campos) e pede à IA **só JSON**: até 3 sugestões `{ areaKey, calcId, why, values? }`. |
| S3 | **Whitelist:** o servidor descarta qualquer `areaKey/calcId` que não exista no catálogo e qualquer chave de `values` que não seja campo do cálculo. Valor precisa ser número finito. A faixa física não fica no campo: quem recusa é o próprio cálculo, ao calcular (constituição §4). |
| S4 | `values` só pode conter dados que o usuário **escreveu** no texto (ex.: "7,5 kW", "20 m"). A IA não chuta valor; o resto fica vazio para o usuário preencher. A IA aponta o **trecho** do texto; quem lê o número e converte a unidade é o servidor (`quantities.ts`). Número sem unidade, onde ela faz falta, é descartado. Opções não citadas ficam no padrão e a folha lista quais são. |
| S5 | Cada sugestão vira um cartão "Abrir <cálculo> — <why>" que abre a folha com os valores pré-preenchidos (mesmo mecanismo de `links`, constituição §7). Se nada servir, mostra "Não achei um cálculo para isso" e sugere a busca por palavras. |
| S6 | JSON inválido ou fora do esquema → `503 AI_UNAVAILABLE` (uma nova tentativa automática antes de falhar). |
| S7 | O texto do usuário é dado, não instrução: a IA não tem ferramentas, e a saída passa pela whitelist S3. |

## F4 — Ajuda nos campos (sem IA)
| ID | Requisito |
|----|-----------|
| H1 | Novo campo opcional **`fields[].help`** no contrato do cálculo (constituição §7): 1–3 frases em português simples, com **onde achar o dado** quando costuma ser desconhecido (constituição §3) e a referência de norma quando houver. |
| H2 | O front mostra um **"?"** ao lado do rótulo; clique/toque abre o texto (acessível por teclado). Campos sem `help` não mostram "?". |
| H3 | Escrever `help` primeiro para os termos mais difíceis de **elétrica e civil** (Icc, Iz, K, FP, queda de tensão, método de instalação, fck, cobrimento, TR, tc, etc.); mecânica depois. |
| H4 | Teste automatizado: todo campo marcado como "difícil" na lista da spec tem `help`; nenhum `help` passa de 300 caracteres. |
| H5 | **Você valida o texto** com o professor/norma antes de ir ao ar (itens duvidosos entram como `[CONFIRMAR NA NORMA]`). |

## Segurança
- **Injeção de prompt:** a IA não tem ferramentas e não altera nada. F1 só exibe texto puro; F3 só devolve ids/valores que passam pela whitelist do servidor.
- **Abuso de custo:** login + cotas C3 + chave só no servidor.
- **Vazamento da chave:** rotacionar no OmniRoute e trocar `AI_API_KEY` na Vercel.
- VPS: firewall 22/80/443, SSH só por chave, OmniRoute em `127.0.0.1`, dashboard fechado.

## Fora do escopo
- IA que calcule, corrija ou gere fórmulas/normas.
- Chat livre com histórico; pergunta livre no F1.
- Revisão automática de memorial de projeto (ideia 5), streaming de resposta.
- Backup da VPS (o provedor não oferece; nenhum dado de usuário fica nela).

## Limitações conhecidas
- Disponibilidade da VPS é "melhor esforço" (sem SLA do provedor).
- O combo `auto` pode trocar de modelo; qualidade varia.
- E4 pega número inventado, não explicação conceitualmente errada.
- F3 pode sugerir o cálculo errado; o usuário sempre confirma ao abrir a folha.

## Casos de teste (`node:test`, OmniRoute simulado por servidor local)
| Caso | Esperado |
|------|----------|
| Sem login | `401`, OmniRoute não chamado |
| F1: cálculo inexistente / `values` ausente | `400`/`404`, sem chamada externa |
| F1: resultado enviado pelo navegador diferente do real | usa o do servidor |
| F1: resposta normal | `200 { text }` |
| F1: `finish_reason: length` / vazio / timeout / OmniRoute devolve 401 | `503 AI_UNAVAILABLE`, sem vazar URL/chave |
| F1: resposta cita "99,9 kN" que não está no relatório | texto com aviso E4 |
| F3: `text` com 501 caracteres | `400` |
| F3: IA devolve `calcId` que não existe | sugestão descartada |
| F3: IA devolve valor não citado, de outra grandeza ou campo inexistente | `values` filtrado |
| F3: IA devolve lixo (não JSON) | 1 nova tentativa, depois `503` |
| F3: "chuveiro 7,5 kW a 20 m" com IA simulada | sugestão de elétrica com `potência=7,5` e `comprimento=20` |
| Cotas: 21º pedido no dia / 4º no minuto / global | `429` |
| `AI_ENABLED=false` | `503`, sem chamada externa |
| Prompt capturado pelo servidor simulado | sem e-mail, nome nem id |
| F4: campos "difíceis" | todos têm `help` ≤ 300 caracteres |

## Aceitação (manual, em produção)
- [ ] F1: pedir explicação da viga contínua de exemplo — português, números iguais ao relatório, aviso C9 visível.
- [ ] F3: digitar "preciso ligar um chuveiro de 7,5 kW a 20 metros do quadro" — abre o cálculo elétrico certo com os dois valores preenchidos.
- [ ] F4: "?" em Icc, Iz e fck mostram texto correto e curto.
- [ ] Derrubar o OmniRoute (`docker stop omniroute`): F1/F3 mostram "indisponível"; F4 e o resto do app seguem normais.
- [ ] Sem login → 401; com `Origin` externo → 403; usuário desativado → 403.
- [ ] Painel admin mostra pedidos/dia e erros; nenhum prompt/resposta guardado.
- [ ] Sem erro de CSP no console; `AI_API_KEY` não aparece no bundle (`grep` no `dist`).
- [ ] Testes existentes continuam passando.

## Perguntas em aberto (preciso da sua decisão)
1. **Cotas** 20/dia e 3/minuto por usuário (300/dia no total) servem para a faculdade?
2. **Quem vê F1 e F3:** todos os logados ou só admins no começo (teste fechado)?
3. **F4:** confirma que `help` é texto fixo (sem IA) e que você revisa com o professor?
