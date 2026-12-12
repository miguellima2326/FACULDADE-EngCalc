# Tarefas — Spec 015

Legenda: 👤 = precisa do usuário.

## Fase 1 — Base
- [ ] T1.1 Migração `008_ai_kinds.sql` (kind aceita `client` e `memorial`)
- [ ] T1.2 `ai.ts`: `AiKind` com os novos tipos; cota diária do memorial (`AI_USER_MEMORIAL_DAILY`, padrão 5); testes de cota
- [ ] T1.3 Resumo do admin conta texto para o cliente e memorial; linha em `admin.tsx`

## Fase 2 — F5: texto para o cliente
- [ ] T2.1 Extrair `recompute()` de `explainResult` sem mudar o comportamento da F1
- [ ] T2.2 Prompt `CLIENT` (W2, W3) e `POST /api/ai/client-text`
- [ ] T2.3 Front: `useAiText("client")`, botão "texto para o cliente", painel com `textarea`, copiar, enviar pelo WhatsApp, compartilhar e aviso
- [ ] T2.4 Testes: 401/403, prompt sem dados pessoais, ✗ no prompt, verificação de números

## Fase 3 — F6: memorial (servidor)
- [ ] T3.1 `memorial.ts`: prompt JSON, relatórios sem passo a passo, numeração 1..n
- [ ] T3.2 `parseMemorial` tolerante (M5) e nova tentativa
- [ ] T3.3 `POST /api/ai/memorial/:id`: dono, 1–20 cálculos, cota própria
- [ ] T3.4 Testes: 403 (outro usuário e link de leitura), 400 (vazio, 21), prompt sem nome/cliente/descrição, JSON quebrado, 429 no 6º

## Fase 4 — F6: memorial (tela)
- [ ] T4.1 `memorial.tsx`: montagem do documento (cabeçalho, aviso de ✗, seções, pendências, assinatura, aviso)
- [ ] T4.2 Área editável, copiar para o Word (`text/html`), gerar PDF só do memorial
- [ ] T4.3 Botão no projeto (só dono, só com IA ligada); estados carregando/erro
- [ ] T4.4 Conferência visual (computador e celular, claro e escuro)

## Fase 5 — Fechamento
- [ ] T5.1 Teste com a IA real: F5 em 3 cálculos (um com ✗) e F6 num projeto de 3 cálculos; medir tempo
- [ ] T5.2 👤 Autorizar a migração 008 no Neon (produção)
- [ ] T5.3 👤 Aceitação local (checklist da spec)
- [ ] T5.4 `npm test`, build, `grep` de segredos no `dist`; atualizar `specs/README.md`
