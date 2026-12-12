# Plano — Spec 015 (texto para o cliente e memorial descritivo)

## Decisões
| Tema | Decisão | Por quê |
|------|---------|---------|
| Formato e envio | memorial genérico; botão "enviar pelo WhatsApp" (`https://wa.me/?text=` com o texto editado, em nova aba) + copiar + menu do celular | decidido pelo usuário em 2026-12-12 |
| Onde o memorial é montado | **no navegador**: o servidor devolve só os trechos de texto da IA; o front junta com cabeçalho, entradas e relatórios que já tem do projeto | nome do cliente/projeto/responsável nunca sai do navegador para a IA (K2) e os números nunca passam pela IA (M4) |
| Cálculos no prompt do memorial | numerados 1..n (sem id do banco), relatório **sem o passo a passo** (corta em `── PASSO A PASSO`), até 2.500 caracteres cada | prompt menor e mais rápido; a IA só precisa dos resultados |
| Texto para o cliente | mesma rota base da explicação, com outro prompt (`audience`) | reaproveita recálculo, validação e verificação de números da F1 |
| Copiar para o Word | `ClipboardItem` com `text/html` + `text/plain`; sem suporte, só texto | títulos e tabelas chegam formatados no Word |
| Edição | memorial em área `contentEditable`; texto para o cliente em `textarea` | o profissional ajusta antes de copiar (W5, M6); nada é salvo |

## Arquitetura
```
backend:  migrations/008_ai_kinds.sql   (kind aceita client e memorial)
          ai.ts         AiKind += client | memorial; cota diária própria do memorial; resumo com as novas funções
          explain.ts    recompute() compartilhado + prompt CLIENT (F5)
          memorial.ts   memorialMessages(), parseMemorial(), makeMemorial()  (F6)
          app.ts        POST /api/ai/client-text, POST /api/ai/memorial/:id
frontend: ai.tsx        useExplain vira useAiText(kind): "explain" | "client"
          worksheet.tsx botão "texto para o cliente" na fileira de ações
          memorial.tsx  MemorialPanel: gera, monta, edita, copia, imprime
          projects.tsx  botão "memorial descritivo" (só dono, só com IA ligada)
          admin.tsx     contagem por função
```

## Fases
| # | Fase | Entrega |
|---|------|---------|
| 1 | **Base** — migração 008, novos tipos, cota do memorial, resumo do admin | F5 e F6 podem registrar uso |
| 2 | **F5** — rota, prompt, botão e painel | texto para o cliente funcionando |
| 3 | **F6 servidor** — prompt JSON, leitura tolerante, rota com dono e limites | memorial em JSON validado |
| 4 | **F6 tela** — montagem do documento, edição, copiar para o Word, PDF | memorial completo |
| 5 | **Fechamento** — teste com a IA real, aceitação local, migração em produção (autorizada), docs | pronto para o PR |

## Detalhes

### Migração 008
```sql
alter table "ai_usage" drop constraint if exists "ai_usage_kind_check";
alter table "ai_usage" add constraint "ai_usage_kind_check"
  check ("kind" in ('explain', 'suggest', 'client', 'memorial'));
```
Aplicar em produção **só com autorização** (o banco do `.env.local` é o de produção).

### F5 — `POST /api/ai/client-text`
1. `recompute(payload)` (extraído de `explainResult`): valida, recalcula, monta entradas e relatório.
2. Prompt `CLIENT`: leigo, até 120 palavras, no máximo 4 números, sem preço/prazo/marca/promessa;
   com ✗ ou ⚠, dizer que precisa ajustar ou confirmar antes de executar (W2, W3).
3. Mesma verificação de números (E4) e mesma resposta `{ text, warning? }`.

### F6 — `POST /api/ai/memorial/:id`
1. Dono (`ownProject`), 1 a 20 cálculos (M1, M2).
2. Cota: além das cotas gerais, no máximo `AI_USER_MEMORIAL_DAILY` (padrão 5) memoriais por dia (M8).
3. Prompt pede **só JSON** com três trechos e sem números: `{"objeto":"…","criterios":"…","consideracoes":"…"}`;
   normas só se aparecem nos relatórios; sem afirmar aprovação se houver ✗.
4. `parseMemorial`: extrai o objeto, corta textos longos, troca trecho faltante por texto neutro (M5).
   Nenhum campo útil → nova tentativa (`askAI` com `parse`).
5. `askAI` com `parallel: 2` e `maxTokens: 4000`: duas chamadas iguais, vale a primeira boa, a outra é cancelada.
6. Verificação de números sobre os três trechos (K3). Resposta `{ objeto, criterios, consideracoes, warning? }`.
7. Resumo de cada cálculo montado no front a partir das linhas ✓ ✗ ⚠ do relatório salvo.

### F6 — tela
- `MemorialPanel` recebe o projeto já carregado (`p.items` com `inputs` e `report`) e o nome do responsável.
- Monta: cabeçalho, aviso de ✗ (se houver linha com ✗), seções 1–5 da spec, campo de assinatura e aviso de rascunho.
- Resultados de cada cálculo = linhas do relatório até `── PASSO A PASSO`; Pendências = toda linha com ✗ ou ⚠.
- "gerar PDF": classe no `<body>` durante a impressão para imprimir só o memorial (e não o PDF do projeto).

## Testes
- `apps/backend/test/client-text.test.ts` e `memorial.test.ts`, no estilo de `explain.test.ts`
  (IA simulada + PGlite + rota real com Better Auth): todos os casos da tabela da spec.
- Prompt capturado: sem nome do projeto, cliente, descrição, responsável, e-mail ou id (K2).
- Teste ao vivo (script temporário, chave em `~/.omniroute-key`): 3 cálculos para F5 e 1 projeto para F6,
  medindo tempo (precisa caber em 25 s).

## Riscos e mitigação
| Risco | Mitigação |
|-------|-----------|
| Memorial passar de 25 s | IA só no texto corrido, ~500 palavras, relatórios sem passo a passo, limite de 20 cálculos; medir na fase 5 |
| Texto para o cliente "vender" demais ou prometer | regras W3 no prompt + teste ao vivo com resultado ✗ |
| Copiar para o Word perder formatação | `text/html` no clipboard; conferir no LibreOffice/Word na aceitação |
| Migração em produção | aditiva e reversível (só troca a regra da coluna); pedir autorização antes |
