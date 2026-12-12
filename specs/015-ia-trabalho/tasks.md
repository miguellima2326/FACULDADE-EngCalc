# Tarefas — Spec 015

Legenda: 👤 = precisa do usuário.

## Fase 1 — Base
- [x] T1.1 Migração `008_ai_kinds.sql` (kind aceita `client` e `memorial`)
- [x] T1.2 `ai.ts`: `AiKind` com os novos tipos; cota diária do memorial (`AI_USER_MEMORIAL_DAILY`, padrão 5); testes de cota
- [x] T1.3 Resumo do admin conta texto para o cliente e memorial; linha em `admin.tsx`

## Fase 2 — F5: texto para o cliente
- [x] T2.1 Extrair `recompute()` de `explainResult` sem mudar o comportamento da F1
- [x] T2.2 Prompt `CLIENT` (W2, W3) e `POST /api/ai/client-text`
- [x] T2.3 Front: `useAiText("client")`, botão "texto para o cliente", painel com `textarea`, copiar, enviar pelo WhatsApp, compartilhar e aviso
- [x] T2.4 Testes: 401/403, prompt sem dados pessoais, ✗ no prompt, verificação de números
- [x] T2.5 Resposta cortada (modelo "pensa" sem parar, ~1 em 5) ganha nova tentativa; função da Vercel com 60 s e IA com 50 s; texto do cliente sem passo a passo

## Fase 3 — F6: memorial (servidor)
- [x] T3.1 `memorial.ts`: prompt JSON com três trechos (objeto, critérios, considerações), relatórios sem passo a passo, numeração 1..n
- [x] T3.2 `parseMemorial` tolerante (M5) e nova tentativa
- [x] T3.3 `POST /api/ai/memorial/:id`: dono, 1–20 cálculos, cota própria
- [x] T3.5 Duas chamadas em paralelo (`parallel: 2`); teste real: 5 de 5 em 11–16 s
- [x] T3.4 Testes: 403 (outro usuário e link de leitura), 400 (vazio, 21), prompt sem nome/cliente/descrição, JSON quebrado, 429 no 6º

## Fase 4 — F6: memorial (tela)
- [x] T4.1 `memorial.tsx`: montagem do documento (cabeçalho, aviso de ✗, seções, pendências, assinatura, aviso)
- [x] T4.2 Área editável, copiar para o Word (`text/html`), gerar PDF só do memorial
- [x] T4.3 Botão no projeto (só dono, só com IA ligada); estados carregando/erro
- [x] T4.4 Conferência visual (computador e celular, claro e escuro)

## Fase 5 — Fechamento
- [x] T5.1 Teste com a IA real (2026-12-12): F6 5 de 5 em 11–16 s; F5 com uma chamada só falhou 1 de 6, então F5 e F1 passaram a usar duas chamadas em paralelo: 8 de 8 em 2–17 s
- [x] T5.2 Migração 008 aplicada no Neon (produção) em 2026-12-12, autorizada pelo usuário; dados iguais antes e depois
- [ ] T5.3 👤 Aceitação local (checklist da spec)
- [x] T5.4 `npm test`, build, `grep` de segredos no `dist`; atualizar `specs/README.md`
