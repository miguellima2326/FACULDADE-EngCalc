# Plano — Spec 016 (o que falta e como conseguir)

## Decisões
| Tema | Decisão | Por quê |
|------|---------|---------|
| Onde aparece o quadro (O1) | só em cálculos abertos pelo "achar o cálculo" | decidido pelo usuário em 2026-12-12; estender depois se ficar bom |
| Cálculo de tomada / aparelhos | fora; vai para o backlog como F-E8 (futura spec 017) | decidido pelo usuário em 2026-12-12; é cálculo, tem de estar no `@engcalc/core` |
| Textos de ajuda no prompt | **não vão** para a IA. O prompt pede dicas de *onde olhar*, sem números; o código confere depois | mandar a `AJUDA` dos 30 cálculos deixaria o prompt umas 3 vezes maior e mais lento. A conferência pelo código (O6) já protege contra número inventado |
| Conferência de números (O6) | `unknownNumbers()` da F1, com a fonte = pedido + `AJUDA[calcId][campo]` (dica) ou pedido + todas as ajudas do cálculo (alerta) ou só o pedido (`noMatch`) | reaproveita o verificador testado, que já aceita inteiros pequenos ("2 ramos") e arredondamentos |
| Trecho reprovado | só aquele trecho cai; dica cai para o texto de ajuda genérico | uma dica ruim não deve derrubar a sugestão inteira |
| Dicas e alerta onde | só na 1ª sugestão, até 5 campos | resposta menor e mais rápida (risco de tempo) |
| Paralelo | `askAI(..., { parallel: 2 })` também na F3 | a resposta cresce; mesma solução que resolveu F1, F5 e F6 |
| Como as dicas chegam à folha | a sugestão leva `tips` e `alert`; ao abrir, viram parte do `Preset` (`missingTips`) | a folha já recebe `values`, `origin` e `checkOptions` por esse caminho |
| Campos "faltando" | visíveis (`dependsOn` respeitado), não opcionais (`optional`), não `select`, vazios | `select` sempre tem valor padrão e já é coberto pelo aviso `checkOptions` |

## Arquitetura
```
backend:  suggest.ts    prompt: profissionais (O5), missing/alert na 1ª, noMatch (O4);
                        checkTips(), checkAlert(), checkNoMatch(); parallel: 2
                        resposta: { suggestions: [{ ..., tips?, alert? }], noMatch? }
core:     (sem mudança) AJUDA já exportada
frontend: ai.tsx        SuggestBox: mostra alerta na 1ª sugestão e o bloco noMatch;
                        onOpen passa tips junto dos valores
          main.tsx      openCalc repassa tips no Preset
          worksheet.tsx Preset.missingTips; <MissingBox> acima dos campos
          styles.css    quadro "Faltam N dados", item com ✦ IA, bloco noMatch
```

## Fases
| # | Fase | Entrega |
|---|------|---------|
| 1 | **O1 sem IA** — quadro "Faltam N dados" com a ajuda dos campos | funciona já com a IA desligada |
| 2 | **Servidor** — prompt novo, leitura e conferência de `missing`, `alert`, `noMatch`; paralelo | resposta nova validada e testada |
| 3 | **Tela** — dicas no quadro, alerta na sugestão, bloco "nenhum cálculo serve" | fluxo completo |
| 4 | **Fechamento** — teste com a IA real nos 3 casos da aceitação, tempo, docs, backlog | pronto para o PR |

## Detalhes

### Prompt (trechos novos)
- Abertura: *"Você ajuda profissionais (eletricistas, técnicos, engenheiros, pessoal de obra) a achar o cálculo certo..."*
- Na 1ª sugestão: `"missing":[{"field":"id","tip":"..."}]` para até 5 campos que o pedido não informou: **onde achar ou como medir** na situação descrita, até 25 palavras, **sem números**. Só campos do cálculo escolhido.
- `"alert"`: opcional, até 30 palavras, um cuidado de segurança ou execução ligado ao pedido; sem números; omitir se não houver.
- Cálculo mais completo do que o necessário: pode sugerir, e dizer isso no `alert`.
- Nenhum cálculo resolve bem: `{"suggestions":[],"noMatch":{"why":"...","check":["..."]}}`, sem contas e sem resultados.

### Leitura e conferência (`suggest.ts`)
1. `check()` atual continua igual para `id`, `why` e `values`.
2. `checkTips(item, calc, values, text)`: só na 1ª sugestão; `field` existe, não é `select`, não é opcional, não veio preenchido em `values`; sem repetidos; até 5; `tip` limpo e cortado em ~200 caracteres; reprovado se `unknownNumbers(tip, text + AJUDA[calc.id][field])` não for vazio.
3. `checkAlert()`: limpo, até ~240 caracteres, reprovado com número fora de pedido + ajudas do cálculo.
4. `checkNoMatch()`: só se a lista final de sugestões ficou vazia; `why` até ~200, `check` até 4 itens de ~160; item com número fora do pedido cai.
5. Resposta: `{ suggestions, noMatch? }`. Resposta antiga (sem os campos novos) continua válida (O9).

### Tela
- `SuggestBox`: a 1ª sugestão mostra `⚠ alerta` abaixo do "porquê". Com `noMatch`: título "Nenhum cálculo do EngCalc resolve isso diretamente", o motivo e a lista "O que verificar", mais o aviso fixo da F3.
- `MissingBox` (na folha, acima dos campos, logo abaixo de "valores vindos de"): *"Faltam N dados para calcular"*; cada item = rótulo curto do campo + dica (✦ IA) ou texto de ajuda; clicar foca o campo (`#in-<id>`). Recalcula a cada digitação; some com tudo preenchido.
- Celular: lista em uma coluna; a dica quebra linha normalmente.

## Riscos e testes
Ver a spec (Riscos, Testes de aceitação). Os testes do servidor usam o servidor de IA simulado já existente
(`suggest.test.ts`); o quadro O1 é coberto por uma função pura `missingFields(calc, values)` testada sem navegador.
